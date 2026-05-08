import { describe, expect, it, vi } from 'vitest';
import type { FlowApi } from '../../types/FlowAction/index.js';
import type { FlowSignal } from '../../types/FlowSignal/index.js';
import { EventRouter } from './index.js';

function mockApi(): FlowApi<Record<string, unknown>> {
	return {
		step: {
			next: <T>(data: T) => ({ type: 'next' as const, data }),
			jump: <T>(target: string, data: T) => ({
				type: 'jump' as const,
				target,
				data,
			}),
			halt: (reason: string) => ({ type: 'halt' as const, reason }),
			fail: (error: unknown) => ({ type: 'fail' as const, error }),
			again: (error?: unknown) => ({ type: 'again' as const, error }),
		},
		context: Object.freeze({}),
		updateContext: (patch) => Object.freeze({ ...patch }),
		emit: vi.fn(),
	};
}

describe('EventRouter', () => {
	it('dispatches to handler matching base event', async () => {
		const router = new EventRouter();
		const handler = vi.fn();
		router.on('step', handler);

		const api = mockApi();
		await router.emit('step', { name: 'my-step', input: 42 }, api, 'my-step');

		expect(handler).toHaveBeenCalledOnce();
		expect(handler).toHaveBeenCalledWith({ name: 'my-step', input: 42 }, api);
	});

	it('dispatches to handler matching parameterized glob pattern', async () => {
		const router = new EventRouter();
		const handler = vi.fn();
		router.on('step:validate-*', handler);

		const api = mockApi();
		await router.emit(
			'step',
			{ name: 'validate-user', input: {} },
			api,
			'validate-user',
		);

		expect(handler).toHaveBeenCalledOnce();
	});

	it('does NOT dispatch when glob does not match', async () => {
		const router = new EventRouter();
		const handler = vi.fn();
		router.on('step:validate-*', handler);

		const api = mockApi();
		await router.emit(
			'step',
			{ name: 'process-user', input: {} },
			api,
			'process-user',
		);

		expect(handler).not.toHaveBeenCalled();
	});

	it('returns last non-undefined signal (last-signal-wins)', async () => {
		const router = new EventRouter();
		const signal1: FlowSignal = { type: 'halt', reason: 'first' };
		const signal2: FlowSignal = {
			type: 'jump',
			target: 'recovery',
			data: null,
		};

		router.on('step', () => signal1);
		router.on('step', () => signal2);

		const api = mockApi();
		const result = await router.emit(
			'step',
			{ name: 'x', input: null },
			api,
			'x',
		);

		expect(result).toEqual(signal2);
	});

	it('returns undefined when handler returns undefined', async () => {
		const router = new EventRouter();
		router.on('step', () => undefined);

		const api = mockApi();
		const result = await router.emit(
			'step',
			{ name: 'x', input: null },
			api,
			'x',
		);

		expect(result).toBeUndefined();
	});

	it('returns undefined when no handlers match', async () => {
		const router = new EventRouter();
		router.on('step:validate-*', vi.fn());

		const api = mockApi();
		const result = await router.emit(
			'step',
			{ name: 'process-x', input: null },
			api,
			'process-x',
		);

		expect(result).toBeUndefined();
	});

	it('base signal handler matches any signal emission', async () => {
		const router = new EventRouter();
		const handler = vi.fn();
		router.on('signal', handler);

		const api = mockApi();
		const payload = {
			step: 'my-step',
			signal: { type: 'next' as const, data: 42 },
		};
		await router.emit('signal', payload, api, 'next', 'my-step');

		expect(handler).toHaveBeenCalledOnce();
		expect(handler).toHaveBeenCalledWith(payload, api);
	});

	it('matches signal:next:validate-* with two segments', async () => {
		const router = new EventRouter();
		const handler = vi.fn();
		router.on('signal:next:validate-*', handler);

		const api = mockApi();
		await router.emit(
			'signal',
			{ step: 'validate-user', signal: { type: 'next', data: null } },
			api,
			'next',
			'validate-user',
		);

		expect(handler).toHaveBeenCalledOnce();
	});

	it('does NOT match signal:next:validate-* for non-matching segments', async () => {
		const router = new EventRouter();
		const handler = vi.fn();
		router.on('signal:next:validate-*', handler);

		const api = mockApi();
		await router.emit(
			'signal',
			{ step: 'process-user', signal: { type: 'next', data: null } },
			api,
			'jump',
			'validate-user',
		);

		expect(handler).not.toHaveBeenCalled();
	});

	it('matches custom:audit-* pattern for custom events', async () => {
		const router = new EventRouter();
		const handler = vi.fn();
		router.on('custom:audit-*', handler);

		const api = mockApi();
		await router.emit(
			'custom',
			{ event: 'audit-start', data: {} },
			api,
			'audit-start',
		);

		expect(handler).toHaveBeenCalledOnce();
	});

	it('does NOT match custom:audit-* for non-matching custom events', async () => {
		const router = new EventRouter();
		const handler = vi.fn();
		router.on('custom:audit-*', handler);

		const api = mockApi();
		await router.emit(
			'custom',
			{ event: 'log-start', data: {} },
			api,
			'log-start',
		);

		expect(handler).not.toHaveBeenCalled();
	});

	it('handles async handlers', async () => {
		const router = new EventRouter();
		const signal: FlowSignal = { type: 'halt', reason: 'async-halt' };
		router.on('step', async () => {
			await new Promise((r) => setTimeout(r, 10));
			return signal;
		});

		const api = mockApi();
		const result = await router.emit(
			'step',
			{ name: 'x', input: null },
			api,
			'x',
		);

		expect(result).toEqual(signal);
	});

	it('invokes multiple matching handlers in registration order', async () => {
		const router = new EventRouter();
		const order: number[] = [];

		router.on('step', () => {
			order.push(1);
			return undefined;
		});
		router.on('step:my-*', () => {
			order.push(2);
			return undefined;
		});
		router.on('step', () => {
			order.push(3);
			return undefined;
		});

		const api = mockApi();
		await router.emit('step', { name: 'my-step', input: null }, api, 'my-step');

		expect(order).toEqual([1, 2, 3]);
	});
});
