import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { FlowApi, FlowSignal } from '../dist/index.js';
import {
	createFlow,
	EventRouter,
	FlowBuilder,
	FlowValidationError,
} from '../dist/index.js';

// ─── 1. Bundle Exports ──────────────────────────────────────────

describe('Bundle Exports', () => {
	it('exports createFlow factory', () => {
		expect(typeof createFlow).toBe('function');
	});

	it('exports FlowBuilder class', () => {
		expect(typeof FlowBuilder).toBe('function');
	});

	it('exports EventRouter class', () => {
		expect(typeof EventRouter).toBe('function');
	});

	it('exports FlowValidationError class', () => {
		expect(typeof FlowValidationError).toBe('function');
	});
});

// ─── 2. Linear Flows ───────────────────────────────────────────────

describe('Linear Flows', () => {
	it('executes a single step', async () => {
		const result = await createFlow({})
			.step('only', async (_, { step }) => step.next(42))
			.run();

		expect(result).toEqual({ ok: true, data: 42 });
	});

	it('executes steps in sequence, passing data forward', async () => {
		const result = await createFlow({})
			.step('start', async (_, { step }) => step.next(1))
			.step('double', async (n: unknown, { step }) =>
				step.next((n as number) * 2),
			)
			.step('format', async (n: unknown, { step }) => step.next(`result: ${n}`))
			.run();

		expect(result).toEqual({ ok: true, data: 'result: 2' });
	});

	it('passes initial input to the first step', async () => {
		const result = await createFlow({})
			.step('echo', async (input: unknown, { step }) => step.next(input))
			.run('seed-value');

		expect(result).toEqual({ ok: true, data: 'seed-value' });
	});

	it('handles an empty flow (no steps)', async () => {
		const result = await createFlow({}).run();
		expect(result.ok).toBe(true);
		expect(result.data).toBeNull();
	});
});

// ─── 3. Jump & Branch ──────────────────────────────────────────────

describe('Jump & Branch', () => {
	it('jumps forward, skipping intermediate steps', async () => {
		const result = await createFlow({})
			.step('A', async (_, { step }) => step.jump('C', 'skipped-B'))
			.step('B', async () => {
				throw new Error('should be skipped');
			})
			.step('C', async (data: unknown, { step }) => step.next(data))
			.run();

		expect(result).toEqual({ ok: true, data: 'skipped-B' });
	});

	it('jumps backward to create a loop with exit condition', async () => {
		const result = await createFlow({ i: 0 })
			.step(
				'loop',
				async (
					_: unknown,
					{ step, context, updateContext }: FlowApi<{ i: number }>,
				) => {
					if (context.i < 5) {
						updateContext({ i: context.i + 1 });
						return step.jump('loop', null);
					}
					return step.next(context.i);
				},
			)
			.run();

		expect(result).toEqual({ ok: true, data: 5 });
	});

	it('fails on jump to non-existent step', async () => {
		const result = await createFlow({})
			.step('A', async (_, { step }) => step.jump('GHOST', null))
			.run();

		expect(result.ok).toBe(false);
		expect((result as any).error.message).toContain('not found');
	});
});

// ─── 4. Flow Composition ───────────────────────────────────────────

describe('Flow Composition', () => {
	it('calls a sub-flow and uses its result', async () => {
		const subFlow = createFlow({}).step(
			'multiply',
			async (n: unknown, { step }) => step.next((n as number) * 10),
		);

		const result = await createFlow({})
			.step('main', async (_, { step }) => {
				const sub = await subFlow.run(7);
				return sub.ok ? step.next(sub.data) : step.fail(sub.reason);
			})
			.run();

		expect(result).toEqual({ ok: true, data: 70 });
	});

	it('supports nested sub-flows (3-level deep)', async () => {
		const L3 = createFlow({}).step('L3', async (s: unknown, { step }) =>
			step.next(String(s).toUpperCase()),
		);
		const L2 = createFlow({}).step('L2', async (s: unknown, { step }) => {
			const r = await L3.run(`${s}c`);
			return r.ok ? step.next(r.data) : step.fail(r.reason);
		});
		const L1 = createFlow({}).step('L1', async (s: unknown, { step }) => {
			const r = await L2.run(`${s}b`);
			return r.ok ? step.next(`${r.data}!`) : step.fail(r.reason);
		});

		const result = await createFlow({})
			.step('root', async (_, { step }) => {
				const r = await L1.run('a');
				return r.ok ? step.next(r.data) : step.fail(r.reason);
			})
			.run();

		expect(result).toEqual({ ok: true, data: 'ABC!' });
	});
});

// ─── 5. Zod Validation ─────────────────────────────────────────────

describe('Validation', () => {
	it('validates step input with a Zod schema via standard-schema adapter', async () => {
		const flow = createFlow({}).step('validated', {
			input: z.string().min(3),
			action: async (s: string, { step }) => step.next(s.length),
		});

		const ok = await flow.run('hello');
		expect(ok).toEqual({ ok: true, data: 5 });

		const fail = await flow.run('hi');
		expect(fail.ok).toBe(false);
		expect((fail as any).error).toBeInstanceOf(FlowValidationError);
	});

	it('validates final output shape', async () => {
		const okFlow = createFlow({})
			.step('produce', async (_, { step }) =>
				step.next({ id: 1, label: 'test' }),
			)
			.output(z.object({ id: z.number(), label: z.string() }));

		const ok = await okFlow.run();
		expect(ok.ok).toBe(true);
		expect(ok.data).toEqual({ id: 1, label: 'test' });

		const failFlow = createFlow({})
			.step('produce-bad', async (_, { step }) => step.next({ id: 'wrong' }))
			.output(z.object({ id: z.number(), label: z.string() }));

		const fail = await failFlow.run();
		expect(fail.ok).toBe(false);
		expect((fail as any).error).toBeInstanceOf(FlowValidationError);
	});
});

// ─── 6. Context Management ─────────────────────────────────────────

describe('Context Management', () => {
	it('accumulates multiple updateContext calls within a step', async () => {
		const result = await createFlow({ a: 0, b: 0, c: 0 })
			.step('batch', async (_, { step, updateContext }) => {
				updateContext({ a: 1 });
				updateContext({ b: 2 });
				updateContext({ c: 3 });
				return step.next(null);
			})
			.step(
				'read',
				async (
					_,
					{ step, context }: FlowApi<{ a: number; b: number; c: number }>,
				) => step.next([context.a, context.b, context.c]),
			)
			.run();

		expect(result).toEqual({ ok: true, data: [1, 2, 3] });
	});

	it('freezes context — mutation throws', async () => {
		let threw = false;

		await createFlow({ val: 'frozen' })
			.step('mutate', async (_, { step, context }) => {
				try {
					(context as { val: string }).val = 'mutated';
				} catch {
					threw = true;
				}
				return step.next(context.val);
			})
			.run();

		expect(threw).toBe(true);
	});
});

// ─── 7. Event System ────────────────────────────────────────────

describe('Event System', () => {
	it('fires lifecycle and routing events sequentially', async () => {
		const events: string[] = [];

		await createFlow({})
			.step('X', async (_, { step }) => step.next(1))
			.step('Y', async (n: unknown, { step }) => step.next((n as number) + 1))
			.on('start', () => {
				events.push('start');
				return undefined;
			})
			.on('step', (p: any) => {
				events.push(`step:${p.name}`);
				return undefined;
			})
			.on('step:X', () => {
				events.push('step:exact-X');
				return undefined;
			})
			.on('signal', (p: any) => {
				events.push(`signal:${p.signal.type}:${p.step}`);
				return undefined;
			})
			.on('signal:next', () => {
				events.push('signal:next');
				return undefined;
			})
			.on('signal:next:Y', () => {
				events.push('signal:next:Y');
				return undefined;
			})
			.on('next', (p: any) => {
				events.push(`next:${p.to}`);
				return undefined;
			})
			.on('transition', (p: any) => {
				events.push(`transition:${p.to}`);
				return undefined;
			})
			.on('finish', (p: any) => {
				events.push(`finish:${p.type}`);
				return undefined;
			})
			.run();

		expect(events).toEqual([
			'start',
			'step:X',
			'step:exact-X',
			'signal:next:X',
			'signal:next',
			'next:Y',
			'transition:Y',
			'step:Y',
			'signal:next:Y',
			'signal:next',
			'signal:next:Y',
			'finish:success',
		]);
	});

	it('intercepts start to halt flow', async () => {
		const result = await createFlow({})
			.step('blocked', async () => {
				throw new Error('should never run');
			})
			.on('start', (_, { step }) => step.halt('BLOCKED_BY_HANDLER'))
			.run();

		expect(result).toEqual({ ok: false, reason: 'BLOCKED_BY_HANDLER' });
	});
});

// ─── 8. Error Handling & Recovery ──────────────────────────────────

describe('Error Handling & Recovery', () => {
	it('catches uncaught throws and returns failure', async () => {
		const result = await createFlow({})
			.step('bomb', async () => {
				throw new Error('BOOM');
			})
			.run();

		expect(result.ok).toBe(false);
		expect(result.reason).toBe('Flow failed');
		expect((result as { error: Error }).error.message).toBe('BOOM');
	});

	it('handles explicit step.fail()', async () => {
		const result = await createFlow({})
			.step('manual', async (_, { step }) => step.fail(new Error('MANUAL')))
			.run();

		expect(result.ok).toBe(false);
		expect((result as { error: Error }).error.message).toBe('MANUAL');
	});

	it('recovers from throw via .on("error") handler', async () => {
		const result = await createFlow({})
			.step('dangerous', async () => {
				throw new Error('CRASH');
			})
			.step('fallback', async (_, { step }) => step.next('recovered'))
			.on('error', (_, { step }) => step.jump('fallback', null))
			.run();

		expect(result).toEqual({ ok: true, data: 'recovered' });
	});

	it('recovers from fail via .on("fail") handler', async () => {
		const result = await createFlow({})
			.step('dangerous', async (_, { step }) => step.fail(new Error('FAIL')))
			.step('fallback', async (_, { step }) => step.next('recovered'))
			.on('fail', (_, { step }) => step.jump('fallback', null))
			.run();

		expect(result).toEqual({ ok: true, data: 'recovered' });
	});

	it('recovers from halt via .on("halt") handler', async () => {
		const result = await createFlow({})
			.step('dangerous', async (_, { step }) => step.halt('HALT'))
			.step('fallback', async (_, { step }) => step.next('recovered'))
			.on('halt', (_, { step }) => step.jump('fallback', null))
			.run();

		expect(result).toEqual({ ok: true, data: 'recovered' });
	});
});

// ─── 9. Again Signal ───────────────────────────────────────────────

describe('Again Signal', () => {
	it('step.again() natively re-executes the step', async () => {
		let runs = 0;

		const result = await createFlow({ tries: 0 })
			.step(
				'retryable',
				async (
					_: unknown,
					{ step, context, updateContext }: FlowApi<{ tries: number }>,
				) => {
					runs++;
					if (context.tries < 2) {
						updateContext({ tries: context.tries + 1 });
						return step.again();
					}
					return step.next(`done:${context.tries}`);
				},
			)
			.run();

		expect(runs).toBe(3);
		expect(result).toEqual({ ok: true, data: 'done:2' });
	});
});

// ─── 10. Entrypoints ────────────────────────────────────────────────

describe('Entrypoints', () => {
	it('starts execution from a named step via positional param', async () => {
		const result = await createFlow({})
			.step('A', async (_, { step }) => step.next('a'))
			.step('B', async (_, { step }) => step.next('b'))
			.step('C', async (_, { step }) => step.next('c'))
			.run(null, 'B');

		expect(result).toEqual({ ok: true, data: 'c' });
	});

	it('passes initial input to the entrypoint step', async () => {
		const result = await createFlow({})
			.step('A', async () => {
				throw new Error('should be skipped');
			})
			.step('B', async (n: unknown, { step }) => step.next((n as number) * 5))
			.run(10, 'B');

		expect(result).toEqual({ ok: true, data: 50 });
	});
});

// ─── 11. Custom Events ──────────────────────────────────────────────

describe('Custom Events', () => {
	it('emits from inside step and handles externally', async () => {
		const payloadData: string[] = [];
		const result = await createFlow({})
			.step('A', async (_, { step, emit }) => {
				await emit('audit', 'working');
				return step.next('a');
			})
			.on('custom:audit', (p: any) => {
				payloadData.push(p.data);
				return undefined;
			})
			.run();

		expect(result).toEqual({ ok: true, data: 'a' });
		expect(payloadData).toEqual(['working']);
	});

	it('allows externally triggering flow.event()', async () => {
		const flow = createFlow({});
		flow.on('custom:ping', (_, { step }) => step.halt('pong'));

		const sig = await flow.event('ping');
		expect(sig).toEqual({ type: 'halt', reason: 'pong' });
	});
});

// ─── 12. Complex Scenarios ──────────────────────────────────────────

describe('Complex Scenarios', () => {
	it('handles full pipeline with events + composition + validation + entrypoints', async () => {
		const trail: string[] = [];

		const subflow = createFlow({})
			.step('sub1', {
				input: z.number().positive(),
				action: async (n: number, { step }) => step.next(n * 2),
			})
			.on('start', () => {
				trail.push('sub-started');
				return undefined;
			})
			.output(z.number());

		const mainFlow = createFlow({})
			.step('init', async (_, { step }) => step.next(10))
			.step('call-sub', async (n: unknown, { step }) => {
				const r = await subflow.run(n);
				return r.ok ? step.next(r.data) : step.fail(r.error);
			})
			.step('finish', async (n: unknown, { step }) => step.next(`final-${n}`))
			.on('step:call-sub', () => {
				trail.push('about-to-call-sub');
				return undefined;
			});

		// Run starting from 'call-sub' providing 50
		const result = await mainFlow.run(50, 'call-sub');

		expect(result).toEqual({ ok: true, data: 'final-100' });
		expect(trail).toEqual(['about-to-call-sub', 'sub-started']);
	});
});
