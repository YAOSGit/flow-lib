import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { FlowSignal } from '../../types/index.js';
import { createFlow } from './index.js';

describe('FlowBuilder', () => {
	it('registers step handlers with .on(pattern)', async () => {
		const flow = createFlow({})
			.step('validate-user', (_, { step }) => step.next('user'))
			.step('validate-email', (_, { step }) => step.next('email'));

		const handler = vi.fn().mockReturnValue(undefined);
		flow.on('step:validate-*', handler);

		await flow.run();
		expect(handler).toHaveBeenCalledTimes(2);
	});

	it('registers signal handlers with .on(pattern)', async () => {
		const flow = createFlow({})
			.step('A', (_, { step }) => step.next('a'))
			.step('B', (_, { step }) => step.next('b'));

		const handler = vi.fn();
		flow.on('signal:next', handler);

		await flow.run();
		expect(handler).toHaveBeenCalledTimes(2);
	});

	it('registers custom event handlers with .on(pattern)', async () => {
		const flow = createFlow({}).step('A', async (_, { step, emit }) => {
			await emit('audit-start', { id: 1 });
			return step.next('a');
		});

		const handler = vi.fn();
		flow.on('custom:audit-*', handler);

		await flow.run();
		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(
			{ event: 'audit-start', data: { id: 1 } },
			expect.anything(),
		);
	});

	it('emits custom event explicitly via .event() and returns signal', async () => {
		const flow = createFlow({});

		const signal: FlowSignal = { type: 'halt', reason: 'stopped' };
		flow.on('custom:my-event', async () => signal);

		const result = await flow.event('my-event', { detail: '123' });
		expect(result).toEqual(signal);
	});

	it('.event() returns undefined if no signal returned', async () => {
		const flow = createFlow({});
		flow.on('custom:info', vi.fn());

		const result = await flow.event('info', null);
		expect(result).toBeUndefined();
	});

	it('simplified run(data, "step-name") entrypoint', async () => {
		const flow = createFlow({})
			.step('A', (_, { step }) => step.next('a'))
			.step('B', (input, { step }) => step.next(`b:${input}`));

		const result = await flow.run('init', 'B');
		expect(result).toEqual({ ok: true, data: 'b:init' });
	});

	it('run(data) from start', async () => {
		const flow = createFlow({}).step('A', (input, { step }) =>
			step.next(`a:${input}`),
		);

		const result = await flow.run('start123');
		expect(result).toEqual({ ok: true, data: 'a:start123' });
	});

	it('run() with no input', async () => {
		const flow = createFlow({}).step('A', (input, { step }) =>
			step.next(input === null ? 'isnull' : 'notnull'),
		);

		const result = await flow.run();
		expect(result).toEqual({ ok: true, data: 'isnull' });
	});

	it('.output(schema) validates output', async () => {
		const flow = createFlow({})
			.step('A', (_, { step }) => step.next(100))
			.output(z.number());

		const result = await flow.run();
		expect(result).toEqual({ ok: true, data: 100 });

		const flowFail = createFlow({})
			.step('A', (_, { step }) => step.next('100'))
			.output(z.number());

		const resultFail = await flowFail.run();
		expect(resultFail.ok).toBe(false);
		expect(resultFail.reason).toBe('Flow failed');
	});

	it('supports flow composition via subFlow.run()', async () => {
		const subFlow = createFlow({})
			.step('sub-A', (input: number, { step }) => step.next(input * 2))
			.output(z.number());

		const mainFlow = createFlow({})
			.step('A', async (input: number, { step }) => {
				const res = await subFlow.run(input);
				if (!res.ok) return step.halt('sub failed');
				return step.next(res.data);
			})
			.step('B', (input: number, { step }) => step.next(input + 5));

		const result = await mainFlow.run(10);
		expect(result).toEqual({ ok: true, data: 25 });
	});

	it('api.emit() inside step works', async () => {
		const flow = createFlow({}).step('A', async (_, { step, emit }) => {
			const res = await emit('my-audit', 'started');
			if (res?.type === 'halt') return res;
			return step.next('a');
		});

		flow.on('custom:my-audit', (_, { step }) => step.halt('no audit allowed'));

		const result = await flow.run();
		expect(result).toEqual({ ok: false, reason: 'no audit allowed' });
	});

	it('full scenario: composition, events, validation, entrypoint', async () => {
		const order: string[] = [];
		const subFlow = createFlow({})
			.step('S1', (input: number, { step, emit }) => {
				emit('sub-started');
				return step.next(input + 1);
			})
			.on('custom:sub-started', () => {
				order.push('sub-started');
				return undefined;
			})
			.output(z.number());

		const mainFlow = createFlow({})
			.step('M1', (_, { step }) => step.next(0))
			.step('M2', async (input: number, { step }) => {
				const res = await subFlow.run(input);
				if (!res.ok) return step.fail(res.error);
				return step.next(res.data);
			})
			.step('M3', (input: number, { step }) => step.next(input * 10))
			.on('start', () => {
				order.push('start');
				return undefined;
			})
			.on('step:*', (payload) => {
				order.push(`step:${payload.name}`);
				return undefined;
			})
			.on('finish', (payload) => {
				order.push(`finish:${payload.type}`);
				return undefined;
			})
			.output(z.number());

		const result = await mainFlow.run(10, 'M2'); // run starting from M2 with input 10
		expect(result).toEqual({ ok: true, data: 110 });

		expect(order).toEqual([
			'start',
			'step:M2',
			'sub-started',
			'step:M3',
			'finish:success',
		]);
	});
});
