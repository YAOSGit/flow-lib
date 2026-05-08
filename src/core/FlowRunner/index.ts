import type { StandardSchemaV1 } from '@standard-schema/spec';
import type { FinishPayload } from '../../types/FlowEvent/index.js';
import type {
	FlowApi,
	FlowContext,
	FlowResult,
	FlowSignal,
} from '../../types/index.js';
import type { EventRouter } from '../EventRouter/index.js';
import { FlowValidationError } from '../FlowValidationError/index.js';
import { makeStepFactory } from '../StepFactory/index.js';
import { StepRegistry } from '../StepRegistry/index.js';
import { StepResolver } from '../StepResolver/index.js';

export class FlowRunner<C extends Record<string, unknown>> {
	private context: FlowContext<C>;
	private readonly registry = new StepRegistry<C>();
	private readonly resolver = new StepResolver<C>();
	private outputSchema?: StandardSchemaV1<unknown, unknown>;
	private maxRetries?: number;

	constructor(
		initialContext: C,
		private readonly router: EventRouter<C>,
	) {
		this.context = Object.freeze({ ...initialContext });
	}

	setOutputSchema(schema: StandardSchemaV1<unknown, unknown>): void {
		this.outputSchema = schema;
	}

	setMaxRetries(max: number): void {
		this.maxRetries = max;
	}

	add(step: Parameters<StepRegistry<C>['add']>[0]): void {
		this.registry.add(step);
	}

	async emitCustom(
		name: string,
		data?: unknown,
	): Promise<FlowSignal | undefined> {
		const payload = { event: name, data };
		return await this.router.emit('custom', payload, this.makeApi(), name);
	}

	async run(
		initialInput: unknown = null,
		from?: string,
	): Promise<FlowResult<unknown>> {
		let pointer = 0;

		if (from) {
			const idx = this.registry.findIndex(from);
			if (idx === -1) {
				return await this.finalize({
					type: 'halt',
					reason: `Entrypoint "${from}" not found.`,
				});
			}
			pointer = idx;
		}

		let currentInput = initialInput;
		let againCount = 0;
		let lastPointer = -1;

		// 1. Before loop: start event
		const startSignal = await this.router.emit(
			'start',
			{ input: currentInput },
			this.makeApi(),
		);
		if (startSignal?.type === 'halt') {
			return await this.finalize({ type: 'halt', reason: startSignal.reason });
		}

		// Outer loop: allows output-schema fail recovery to re-enter the step loop
		// eslint-disable-next-line no-constant-condition
		while (true) {
			while (pointer < this.registry.count) {
				if (pointer !== lastPointer) {
					againCount = 0;
					lastPointer = pointer;
				}
				const stepDef = this.registry.get(pointer);
				if (!stepDef) break;

				try {
					// 2. Before each step: step event
					const stepSignal = await this.router.emit(
						'step',
						{ name: stepDef.name, input: currentInput },
						this.makeApi(),
						stepDef.name,
					);
					if (stepSignal) {
						if (stepSignal.type === 'halt') {
							return await this.finalize({
								type: 'halt',
								reason: stepSignal.reason,
							});
						}
						if (stepSignal.type === 'jump') {
							await this.router.emit(
								'jump',
								{
									from: stepDef.name,
									to: stepSignal.target,
									data: stepSignal.data,
								},
								this.makeApi(),
								stepSignal.target,
							);
							await this.router.emit(
								'transition',
								{
									from: stepDef.name,
									to: stepSignal.target,
									data: stepSignal.data,
								},
								this.makeApi(),
								stepSignal.target,
							);
							const idx = this.registry.findIndex(stepSignal.target);
							if (idx !== -1) {
								pointer = idx;
								currentInput = stepSignal.data;
								continue;
							} else {
								return await this.finalize({
									type: 'error',
									error: new Error(`Step "${stepSignal.target}" not found.`),
									step: stepDef.name,
								});
							}
						}
					}

					// Resolve the step
					const rawSignal = await this.resolver.resolve(
						stepDef,
						currentInput,
						this.makeApi(),
					);

					// 3. After step returns: signal event
					const handlerSignal = await this.router.emit(
						'signal',
						{ step: stepDef.name, signal: rawSignal },
						this.makeApi(),
						rawSignal.type,
						stepDef.name,
					);

					// Effective signal: handler's return OR original
					const signal = handlerSignal ?? rawSignal;

					// Process effective signal
					switch (signal.type) {
						case 'next': {
							const target = this.registry.get(pointer + 1);
							if (target) {
								// 4. On effective next (has target)
								await this.router.emit(
									'next',
									{ from: stepDef.name, to: target.name, data: signal.data },
									this.makeApi(),
									target.name,
								);
								await this.router.emit(
									'transition',
									{ from: stepDef.name, to: target.name, data: signal.data },
									this.makeApi(),
									target.name,
								);
							}
							currentInput = signal.data;
							pointer++;
							break;
						}

						case 'jump': {
							// 5. On effective jump
							await this.router.emit(
								'jump',
								{ from: stepDef.name, to: signal.target, data: signal.data },
								this.makeApi(),
								signal.target,
							);
							await this.router.emit(
								'transition',
								{ from: stepDef.name, to: signal.target, data: signal.data },
								this.makeApi(),
								signal.target,
							);

							const idx = this.registry.findIndex(signal.target);
							if (idx === -1) {
								return await this.finalize({
									type: 'error',
									error: new Error(`Step "${signal.target}" not found.`),
									step: stepDef.name,
								});
							}
							pointer = idx;
							currentInput = signal.data;
							break;
						}

						case 'halt': {
							// 6. On effective halt
							const recovery = await this.router.emit(
								'halt',
								{ reason: signal.reason },
								this.makeApi(),
							);
							if (recovery?.type === 'jump') {
								await this.router.emit(
									'jump',
									{
										from: stepDef.name,
										to: recovery.target,
										data: recovery.data,
									},
									this.makeApi(),
									recovery.target,
								);
								await this.router.emit(
									'transition',
									{
										from: stepDef.name,
										to: recovery.target,
										data: recovery.data,
									},
									this.makeApi(),
									recovery.target,
								);
								const idx = this.registry.findIndex(recovery.target);
								if (idx !== -1) {
									pointer = idx;
									currentInput = recovery.data;
									continue;
								}
							}
							return await this.finalize({
								type: 'halt',
								reason: signal.reason,
							});
						}

						case 'fail': {
							// 7. On effective fail
							const recovery = await this.router.emit(
								'fail',
								{ error: signal.error },
								this.makeApi(),
							);
							if (recovery?.type === 'jump') {
								await this.router.emit(
									'jump',
									{
										from: stepDef.name,
										to: recovery.target,
										data: recovery.data,
									},
									this.makeApi(),
									recovery.target,
								);
								await this.router.emit(
									'transition',
									{
										from: stepDef.name,
										to: recovery.target,
										data: recovery.data,
									},
									this.makeApi(),
									recovery.target,
								);
								const idx = this.registry.findIndex(recovery.target);
								if (idx !== -1) {
									pointer = idx;
									currentInput = recovery.data;
									continue;
								}
							}
							return await this.finalize({ type: 'fail', error: signal.error });
						}

						case 'again': {
							// 8. On effective again
							againCount++;
							if (againCount > (this.maxRetries ?? 100)) {
								const err = new Error(
									`Step "${stepDef.name}" exceeded maximum retries (${this.maxRetries ?? 100})`,
								);
								await this.router.emit('fail', { error: err }, this.makeApi());
								return await this.finalize({ type: 'fail', error: err });
							}
							// re-enter loop (pointer stays)
							break;
						}
					}
				} catch (error) {
					// 9. On catch (throw) — route FlowValidationError through fail path
					if (error instanceof FlowValidationError) {
						const recovery = await this.router.emit(
							'fail',
							{ error },
							this.makeApi(),
						);
						if (recovery?.type === 'jump') {
							await this.router.emit(
								'jump',
								{
									from: stepDef.name,
									to: recovery.target,
									data: recovery.data,
								},
								this.makeApi(),
								recovery.target,
							);
							await this.router.emit(
								'transition',
								{
									from: stepDef.name,
									to: recovery.target,
									data: recovery.data,
								},
								this.makeApi(),
								recovery.target,
							);
							const idx = this.registry.findIndex(recovery.target);
							if (idx !== -1) {
								pointer = idx;
								currentInput = recovery.data;
								continue;
							}
						}
						return await this.finalize({ type: 'fail', error });
					}

					const recovery = await this.router.emit(
						'error',
						{ error, step: stepDef.name },
						this.makeApi(),
					);
					if (recovery?.type === 'jump') {
						await this.router.emit(
							'jump',
							{ from: stepDef.name, to: recovery.target, data: recovery.data },
							this.makeApi(),
							recovery.target,
						);
						await this.router.emit(
							'transition',
							{ from: stepDef.name, to: recovery.target, data: recovery.data },
							this.makeApi(),
							recovery.target,
						);
						const idx = this.registry.findIndex(recovery.target);
						if (idx !== -1) {
							pointer = idx;
							currentInput = recovery.data;
							continue;
						}
					}
					return await this.finalize({
						type: 'error',
						error,
						step: stepDef.name,
					});
				}
			}

			// 10. On loop end — output validation
			if (this.outputSchema) {
				const validation =
					await this.outputSchema['~standard'].validate(currentInput);
				if ('issues' in validation && validation.issues) {
					const err = new FlowValidationError(validation.issues);
					const recovery = await this.router.emit(
						'fail',
						{ error: err },
						this.makeApi(),
					);
					if (recovery?.type === 'jump') {
						const idx = this.registry.findIndex(recovery.target);
						if (idx !== -1) {
							pointer = idx;
							currentInput = recovery.data;
							continue;
						}
					}
					return await this.finalize({ type: 'fail', error: err });
				}
				return await this.finalize({ type: 'success', data: validation.value });
			}

			return await this.finalize({ type: 'success', data: currentInput });
		}
	}

	private makeApi(): FlowApi<C> {
		return {
			step: makeStepFactory(),
			context: this.context,
			updateContext: (patch) => {
				this.context = Object.freeze({ ...this.context, ...patch });
				return this.context;
			},
			emit: async (name: string, data?: unknown) => {
				return this.emitCustom(name, data);
			},
		};
	}

	private async finalize(payload: FinishPayload): Promise<FlowResult<unknown>> {
		await this.router.emit('finish', payload, this.makeApi());
		switch (payload.type) {
			case 'success':
				return { ok: true, data: payload.data };
			case 'halt':
				return { ok: false, reason: payload.reason };
			case 'fail':
				return { ok: false, reason: 'Flow failed', error: payload.error };
			case 'error':
				return { ok: false, reason: 'Flow failed', error: payload.error };
		}
	}
}
