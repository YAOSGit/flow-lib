import { describe, expectTypeOf, it } from 'vitest';
import type { FlowApi } from '../FlowAction/index.js';
import type { FlowSignal } from '../FlowSignal/index.js';
import type {
	CustomPayload,
	ErrorPayload,
	EventPayload,
	FailPayload,
	FinishPayload,
	FlowEvent,
	FlowEventHandler,
	HaltPayload,
	SignalPayload,
	StartPayload,
	StepPayload,
	TransitionPayload,
} from './index.js';

// ─── Payload Shapes ─────────────────────────────────────────

describe('StartPayload', () => {
	it('has readonly input of unknown', () => {
		expectTypeOf<StartPayload>().toEqualTypeOf<{ readonly input: unknown }>();
	});
});

describe('StepPayload', () => {
	it('has readonly name and input', () => {
		expectTypeOf<StepPayload>().toEqualTypeOf<{
			readonly name: string;
			readonly input: unknown;
		}>();
	});
});

describe('SignalPayload', () => {
	it('has readonly step and signal', () => {
		expectTypeOf<SignalPayload>().toEqualTypeOf<{
			readonly step: string;
			readonly signal: FlowSignal;
		}>();
	});
});

describe('TransitionPayload', () => {
	it('has readonly from, to, and data', () => {
		expectTypeOf<TransitionPayload>().toEqualTypeOf<{
			readonly from: string;
			readonly to: string;
			readonly data: unknown;
		}>();
	});
});

describe('HaltPayload', () => {
	it('has readonly reason', () => {
		expectTypeOf<HaltPayload>().toEqualTypeOf<{ readonly reason: string }>();
	});
});

describe('FailPayload', () => {
	it('has readonly error', () => {
		expectTypeOf<FailPayload>().toEqualTypeOf<{ readonly error: unknown }>();
	});
});

describe('ErrorPayload', () => {
	it('has readonly error and step', () => {
		expectTypeOf<ErrorPayload>().toEqualTypeOf<{
			readonly error: unknown;
			readonly step: string;
		}>();
	});
});

describe('FinishPayload', () => {
	it('is a discriminated union of success, halt, fail, and error variants', () => {
		expectTypeOf<FinishPayload>().toEqualTypeOf<
			| { readonly type: 'success'; readonly data: unknown }
			| { readonly type: 'halt'; readonly reason: string }
			| { readonly type: 'fail'; readonly error: unknown }
			| {
					readonly type: 'error';
					readonly error: unknown;
					readonly step: string;
			  }
		>();
	});
});

describe('CustomPayload', () => {
	it('has readonly event and optional data', () => {
		expectTypeOf<CustomPayload>().toEqualTypeOf<{
			readonly event: string;
			readonly data?: unknown;
		}>();
	});
});

// ─── EventPayload Inference ──────────────────────────────────

describe('EventPayload', () => {
	it("'start' resolves to StartPayload", () => {
		expectTypeOf<EventPayload<'start'>>().toEqualTypeOf<StartPayload>();
	});

	it("'step' resolves to StepPayload", () => {
		expectTypeOf<EventPayload<'step'>>().toEqualTypeOf<StepPayload>();
	});

	it("'step:validate-*' resolves to StepPayload", () => {
		expectTypeOf<
			EventPayload<'step:validate-input'>
		>().toEqualTypeOf<StepPayload>();
	});

	it("'signal' resolves to SignalPayload", () => {
		expectTypeOf<EventPayload<'signal'>>().toEqualTypeOf<SignalPayload>();
	});

	it("'signal:next' (one segment) resolves to SignalPayload", () => {
		expectTypeOf<EventPayload<'signal:next'>>().toEqualTypeOf<SignalPayload>();
	});

	it("'signal:next:validate-*' (two segments) resolves to SignalPayload", () => {
		expectTypeOf<
			EventPayload<'signal:next:validate-input'>
		>().toEqualTypeOf<SignalPayload>();
	});

	it("'next' resolves to TransitionPayload", () => {
		expectTypeOf<EventPayload<'next'>>().toEqualTypeOf<TransitionPayload>();
	});

	it("'next:process-*' resolves to TransitionPayload", () => {
		expectTypeOf<
			EventPayload<'next:process-data'>
		>().toEqualTypeOf<TransitionPayload>();
	});

	it("'jump' resolves to TransitionPayload", () => {
		expectTypeOf<EventPayload<'jump'>>().toEqualTypeOf<TransitionPayload>();
	});

	it("'jump:retry' resolves to TransitionPayload", () => {
		expectTypeOf<
			EventPayload<'jump:retry'>
		>().toEqualTypeOf<TransitionPayload>();
	});

	it("'transition' resolves to TransitionPayload", () => {
		expectTypeOf<
			EventPayload<'transition'>
		>().toEqualTypeOf<TransitionPayload>();
	});

	it("'transition:main-flow' resolves to TransitionPayload", () => {
		expectTypeOf<
			EventPayload<'transition:main-flow'>
		>().toEqualTypeOf<TransitionPayload>();
	});

	it("'halt' resolves to HaltPayload", () => {
		expectTypeOf<EventPayload<'halt'>>().toEqualTypeOf<HaltPayload>();
	});

	it("'fail' resolves to FailPayload", () => {
		expectTypeOf<EventPayload<'fail'>>().toEqualTypeOf<FailPayload>();
	});

	it("'error' resolves to ErrorPayload", () => {
		expectTypeOf<EventPayload<'error'>>().toEqualTypeOf<ErrorPayload>();
	});

	it("'finish' resolves to FinishPayload", () => {
		expectTypeOf<EventPayload<'finish'>>().toEqualTypeOf<FinishPayload>();
	});

	it("'custom' resolves to CustomPayload", () => {
		expectTypeOf<EventPayload<'custom'>>().toEqualTypeOf<CustomPayload>();
	});

	it("'custom:audit-*' resolves to CustomPayload", () => {
		expectTypeOf<
			EventPayload<'custom:audit-log'>
		>().toEqualTypeOf<CustomPayload>();
	});

	it('unknown string resolves to never', () => {
		expectTypeOf<EventPayload<'unknown-event'>>().toBeNever();
	});

	it('completely unknown string resolves to never', () => {
		expectTypeOf<EventPayload<'xyz'>>().toBeNever();
	});
});

// ─── FlowEvent Union ────────────────────────────────────────

describe('FlowEvent', () => {
	it("accepts 'start'", () => {
		expectTypeOf<'start'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'step'", () => {
		expectTypeOf<'step'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts parameterized 'step:validate-input'", () => {
		expectTypeOf<'step:validate-input'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'signal'", () => {
		expectTypeOf<'signal'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts parameterized 'signal:next'", () => {
		expectTypeOf<'signal:next'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts two-segment 'signal:next:validate-input'", () => {
		expectTypeOf<'signal:next:validate-input'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'next'", () => {
		expectTypeOf<'next'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts parameterized 'next:process-data'", () => {
		expectTypeOf<'next:process-data'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'jump'", () => {
		expectTypeOf<'jump'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts parameterized 'jump:retry'", () => {
		expectTypeOf<'jump:retry'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'transition'", () => {
		expectTypeOf<'transition'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts parameterized 'transition:main-flow'", () => {
		expectTypeOf<'transition:main-flow'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'halt'", () => {
		expectTypeOf<'halt'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'fail'", () => {
		expectTypeOf<'fail'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'error'", () => {
		expectTypeOf<'error'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'finish'", () => {
		expectTypeOf<'finish'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts 'custom'", () => {
		expectTypeOf<'custom'>().toMatchTypeOf<FlowEvent>();
	});

	it("accepts parameterized 'custom:audit-log'", () => {
		expectTypeOf<'custom:audit-log'>().toMatchTypeOf<FlowEvent>();
	});
});

// ─── FlowEventHandler ───────────────────────────────────────

describe('FlowEventHandler', () => {
	type Ctx = { id: number };

	it('is a function', () => {
		expectTypeOf<FlowEventHandler<StartPayload, Ctx>>().toBeFunction();
	});

	it('accepts payload and api', () => {
		expectTypeOf<FlowEventHandler<StartPayload, Ctx>>().toBeCallableWith(
			{ input: 'test' },
			{} as FlowApi<Ctx>,
		);
	});

	it('returns FlowSignal, undefined, or a Promise of either', () => {
		expectTypeOf<ReturnType<FlowEventHandler<unknown, Ctx>>>().toEqualTypeOf<
			FlowSignal | undefined | Promise<FlowSignal | undefined>
		>();
	});

	it('works with StepPayload', () => {
		expectTypeOf<FlowEventHandler<StepPayload, Ctx>>().toBeFunction();
	});

	it('works with SignalPayload', () => {
		expectTypeOf<FlowEventHandler<SignalPayload, Ctx>>().toBeFunction();
	});
});
