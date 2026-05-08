import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { FlowAction, FlowStepDef } from '../../types/index.js';
import { EventRouter } from '../EventRouter/index.js';
import { FlowValidationError } from '../FlowValidationError/index.js';
import { FlowRunner } from './index.js';

// Local helper to replace createFlow for runner isolated tests
function setupRunner<C extends Record<string, unknown> = {}>(
	context: C = {} as C,
) {
	const router = new EventRouter<C>();
	const runner = new FlowRunner<C>(context, router);
	return {
		runner,
		router,
		step<I = unknown>(name: string, action: FlowAction<I, C>) {
			runner.add({ name, action } as FlowStepDef<unknown, C>);
			return this;
		},
		stepWithInput<I = unknown>(
			name: string,
			input: any,
			action: FlowAction<I, C>,
		) {
			runner.add({ name, input, action } as FlowStepDef<unknown, C>);
			return this;
		},
	};
}

describe('FlowRunner - Complete Workflow and Events', () => {
	it('start event fires and can halt flow', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.next('a'));

		const handler = vi
			.fn()
			.mockImplementation((_, { step }) => step.halt('stopped at start'));
		router.on('start', handler);
		const finish = vi.fn();
		router.on('finish', finish);

		const result = await runner.run('init');
		expect(handler).toHaveBeenCalledWith({ input: 'init' }, expect.anything());
		expect(result).toEqual({ ok: false, reason: 'stopped at start' });
		expect(finish).toHaveBeenCalledWith(
			{ type: 'halt', reason: 'stopped at start' },
			expect.anything(),
		);
	});

	it('step events fire and can jump', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.next('a'));
		step('B', (_, { step }) => step.next('b'));
		step('C', (_, { step }) => step.next('c'));

		const stepHandler = vi.fn().mockImplementation((payload, api) => {
			if (payload.name === 'A') return api.step.jump('C', 'jumped');
			return undefined;
		});
		router.on('step', stepHandler);

		const step2Handler = vi.fn();
		router.on('step:C', step2Handler);

		const transition = vi.fn();
		router.on('transition', transition);

		const result = await runner.run();
		expect(result).toEqual({ ok: true, data: 'c' });
		// A returned jump, so it should emit jump/transition
		expect(transition).toHaveBeenCalledWith(
			{ from: 'A', to: 'C', data: 'jumped' },
			expect.anything(),
		);
		expect(step2Handler).toHaveBeenCalled();
	});

	it('step handler can halt', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.next('a'));

		router.on('step', (_, { step }) => step.halt('no step A'));
		const result = await runner.run();
		expect(result).toEqual({ ok: false, reason: 'no step A' });
	});

	it('signal events fire and can be modified', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.next('a'));
		step('B', (_, { step }) => step.next('b'));

		const signalHandler = vi.fn().mockImplementation((payload, { step }) => {
			if (payload.signal.type === 'next' && payload.step === 'A') {
				// return jump to B
				return step.jump('B', 'intercepted');
			}
			return undefined;
		});
		router.on('signal', signalHandler);

		const nextHandler = vi.fn();
		router.on('signal:next', nextHandler);

		const nextAHandler = vi.fn();
		router.on('signal:next:A', nextAHandler);

		const result = await runner.run();
		expect(signalHandler).toHaveBeenCalled();
		expect(nextHandler).toHaveBeenCalled();
		expect(nextAHandler).toHaveBeenCalled();

		expect(result).toEqual({ ok: true, data: 'b' });
	});

	it('signal:again fires and loop continues', async () => {
		const { runner, router, step } = setupRunner();
		let attempts = 0;
		step('A', (_, { step }) => {
			attempts++;
			if (attempts < 2) return step.again();
			return step.next('done');
		});

		const signalAgainHandler = vi.fn();
		router.on('signal:again', signalAgainHandler);

		const result = await runner.run();
		expect(attempts).toBe(2);
		expect(signalAgainHandler).toHaveBeenCalledTimes(1);
		expect(result).toEqual({ ok: true, data: 'done' });
	});

	it('transition events behavior', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.next('a'));
		step('B', (_, { step }) => step.next('b'));
		// Last step

		const nextHandler = vi.fn();
		router.on('next', nextHandler);

		const transitionHandler = vi.fn();
		router.on('transition', transitionHandler);

		const finish = vi.fn();
		router.on('finish', finish);

		await runner.run();
		// next/transition should only fire from A -> B. Last step B has no target
		expect(nextHandler).toHaveBeenCalledTimes(1);
		expect(nextHandler).toHaveBeenCalledWith(
			{ from: 'A', to: 'B', data: 'a' },
			expect.anything(),
		);
		expect(transitionHandler).toHaveBeenCalledTimes(1);

		expect(finish).toHaveBeenCalledWith(
			{ type: 'success', data: 'b' },
			expect.anything(),
		);
	});

	it('halt recovery', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.halt('stopped'));
		step('B', (_, { step }) => step.next('recovered'));

		router.on('halt', (_, { step }) => step.jump('B', 'data'));

		const result = await runner.run();
		expect(result).toEqual({ ok: true, data: 'recovered' });
	});

	it('fail recovery', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.fail(new Error('fail!')));
		step('B', (_, { step }) => step.next('recovered'));

		router.on('fail', (_, { step }) => step.jump('B', 'data'));

		const result = await runner.run();
		expect(result).toEqual({ ok: true, data: 'recovered' });
	});

	it('error recovery', async () => {
		const { runner, router, step } = setupRunner();
		step('A', () => {
			throw new Error('thrown!');
		});
		step('B', (_, { step }) => step.next('recovered'));

		router.on('error', (_, { step }) => step.jump('B', 'data'));

		const result = await runner.run();
		expect(result).toEqual({ ok: true, data: 'recovered' });
	});

	it('finish event observational only', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.next('a'));

		router.on('finish', (_, { step }) => step.jump('A', 'looping'));

		const result = await runner.run();
		expect(result).toEqual({ ok: true, data: 'a' });
	});

	it('output schema validation fail', async () => {
		const { runner, router, step } = setupRunner();
		step('A', (_, { step }) => step.next(123)); // number
		runner.setOutputSchema(z.string()); // wants string

		const failEvent = vi.fn();
		router.on('fail', failEvent);
		const finishEvent = vi.fn();
		router.on('finish', finishEvent);

		const result = await runner.run();
		expect(result.ok).toBe(false);
		expect((result as any).error).toBeInstanceOf(FlowValidationError);

		expect(failEvent).toHaveBeenCalledTimes(1);
		expect(finishEvent).toHaveBeenCalledWith(
			expect.objectContaining({
				type: 'fail',
				error: expect.any(FlowValidationError),
			}),
			expect.anything(),
		);
	});

	it('custom events', async () => {
		const { runner, router, step } = setupRunner();
		step('A', async (_, { emit, step }) => {
			const sig = await emit('audit', { id: 1 });
			if (sig?.type === 'halt') return sig;
			return step.next('a');
		});

		const customHandler = vi
			.fn()
			.mockImplementation((_, { step }) => step.halt('audit-fail'));
		router.on('custom:audit', customHandler);

		const result = await runner.run();
		expect(customHandler).toHaveBeenCalledWith(
			{ event: 'audit', data: { id: 1 } },
			expect.anything(),
		);
		expect(result).toEqual({ ok: false, reason: 'audit-fail' });
	});

	it('Zod input validation', async () => {
		const { runner, stepWithInput } = setupRunner();
		stepWithInput('A', z.string(), (str: string, { step }) =>
			step.next(str + '!'),
		);

		const result = await runner.run('hello');
		expect(result).toEqual({ ok: true, data: 'hello!' });

		const result2 = await runner.run(123);
		expect(result2.ok).toBe(false);
		expect((result2 as any).error).toBeInstanceOf(FlowValidationError);
	});

	it('simplified run with "from" positional param', async () => {
		const { runner, step } = setupRunner();
		step('A', (_, { step }) => step.next('a'));
		step('B', (data, { step }) => step.next(String(data) + 'b'));

		const result = await runner.run('start', 'B');
		expect(result).toEqual({ ok: true, data: 'startb' });
	});
});
