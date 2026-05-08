import type { StandardSchemaV1 } from '@standard-schema/spec';
import type { EventPayload, FlowEvent } from '../../types/FlowEvent/index.js';
import type {
	FlowAction,
	FlowEventHandler,
	FlowResult,
	FlowSignal,
	FlowStepDef,
} from '../../types/index.js';
import { EventRouter } from '../EventRouter/index.js';
import { FlowRunner } from '../FlowRunner/index.js';

export class FlowBuilder<C extends Record<string, unknown>, O = unknown> {
	private readonly runner: FlowRunner<C>;
	private readonly router: EventRouter<C>;

	constructor(initialContext: C) {
		this.router = new EventRouter<C>();
		this.runner = new FlowRunner<C>(initialContext, this.router);
	}

	step<I = unknown>(
		name: string,
		options:
			| FlowAction<I, C>
			| {
					readonly input?: StandardSchemaV1<unknown, I>;
					readonly action: FlowAction<I, C>;
			  },
	): this {
		const stepDef: FlowStepDef<I, C> =
			typeof options === 'function'
				? { name, action: options }
				: { ...options, name };
		this.runner.add(stepDef as FlowStepDef<unknown, C>);
		return this;
	}

	output<NewO>(schema: StandardSchemaV1<unknown, NewO>): FlowBuilder<C, NewO> {
		this.runner.setOutputSchema(
			schema as unknown as StandardSchemaV1<unknown, unknown>,
		);
		return this as unknown as FlowBuilder<C, NewO>;
	}

	maxRetries(max: number): this {
		this.runner.setMaxRetries(max);
		return this;
	}

	on<E extends FlowEvent>(
		event: E,
		handler: FlowEventHandler<EventPayload<E>, C>,
	): this {
		this.router.on(event, handler);
		return this;
	}

	async event(name: string, data?: unknown): Promise<FlowSignal | undefined> {
		return this.runner.emitCustom(name, data);
	}

	async run(
		initialInput: unknown = null,
		from?: string,
	): Promise<FlowResult<O>> {
		return (await this.runner.run(initialInput, from)) as FlowResult<O>;
	}
}

export function createFlow<C extends Record<string, unknown>>(
	initialContext: C,
): FlowBuilder<C, unknown> {
	return new FlowBuilder<C, unknown>(initialContext);
}
