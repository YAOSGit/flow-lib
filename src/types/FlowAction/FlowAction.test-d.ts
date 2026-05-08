import { describe, expectTypeOf, it } from 'vitest';
import type {
	AgainSignal,
	FailSignal,
	FlowSignal,
	HaltSignal,
	JumpSignal,
	NextSignal,
} from '../FlowSignal/index.js';
import type { FlowAction, FlowApi, FlowContext, StepFactory } from './index.js';

type TestContext = { count: number };

describe('FlowContext', () => {
	it('is a readonly version of the context type', () => {
		expectTypeOf<FlowContext<TestContext>>().toEqualTypeOf<{
			readonly count: number;
		}>();
	});

	it('prevents mutation', () => {
		expectTypeOf<FlowContext<{ value: string }>>().toEqualTypeOf<{
			readonly value: string;
		}>();
	});
});

describe('StepFactory', () => {
	it('next returns a NextSignal', () => {
		expectTypeOf<StepFactory['next']>().toBeFunction();
		expectTypeOf<ReturnType<StepFactory['next']>>().toMatchTypeOf<NextSignal>();
	});

	it('jump returns a JumpSignal', () => {
		expectTypeOf<StepFactory['jump']>().toBeFunction();
		expectTypeOf<ReturnType<StepFactory['jump']>>().toMatchTypeOf<JumpSignal>();
	});

	it('halt returns a HaltSignal', () => {
		expectTypeOf<StepFactory['halt']>().toBeFunction();
		expectTypeOf<ReturnType<StepFactory['halt']>>().toEqualTypeOf<HaltSignal>();
	});

	it('fail returns a FailSignal', () => {
		expectTypeOf<StepFactory['fail']>().toBeFunction();
		expectTypeOf<ReturnType<StepFactory['fail']>>().toEqualTypeOf<FailSignal>();
	});

	it('again returns an AgainSignal', () => {
		expectTypeOf<StepFactory['again']>().toBeFunction();
		expectTypeOf<
			ReturnType<StepFactory['again']>
		>().toEqualTypeOf<AgainSignal>();
	});

	it('does not have back or retry', () => {
		expectTypeOf<StepFactory>().not.toHaveProperty('back');
		expectTypeOf<StepFactory>().not.toHaveProperty('retry');
	});
});

describe('FlowApi', () => {
	it('has readonly step factory', () => {
		expectTypeOf<FlowApi<TestContext>['step']>().toEqualTypeOf<StepFactory>();
	});

	it('has readonly context', () => {
		expectTypeOf<FlowApi<TestContext>['context']>().toEqualTypeOf<
			FlowContext<TestContext>
		>();
	});

	it('has updateContext that accepts a partial patch', () => {
		expectTypeOf<FlowApi<TestContext>['updateContext']>().toBeFunction();
		expectTypeOf<FlowApi<TestContext>['updateContext']>().toBeCallableWith({
			count: 5,
		});
	});

	it('updateContext returns the updated readonly context', () => {
		expectTypeOf<
			ReturnType<FlowApi<TestContext>['updateContext']>
		>().toEqualTypeOf<FlowContext<TestContext>>();
	});

	it('has emit method', () => {
		expectTypeOf<FlowApi<TestContext>['emit']>().toBeFunction();
	});

	it('emit returns Promise<FlowSignal | undefined>', () => {
		expectTypeOf<ReturnType<FlowApi<TestContext>['emit']>>().toEqualTypeOf<
			Promise<FlowSignal | undefined>
		>();
	});

	it('emit accepts an event string and optional data', () => {
		expectTypeOf<FlowApi<TestContext>['emit']>().toBeCallableWith('step:foo', {
			value: 1,
		});
		expectTypeOf<FlowApi<TestContext>['emit']>().toBeCallableWith('halt');
	});
});

describe('FlowAction', () => {
	it('is a plain function, not a generator', () => {
		expectTypeOf<FlowAction<string, TestContext>>().toBeFunction();
	});

	it('accepts input and api parameters', () => {
		expectTypeOf<FlowAction<string, TestContext>>().toBeCallableWith(
			'hello',
			{} as FlowApi<TestContext>,
		);
	});

	it('returns FlowSignal or Promise<FlowSignal>', () => {
		expectTypeOf<ReturnType<FlowAction<string, TestContext>>>().toEqualTypeOf<
			FlowSignal | Promise<FlowSignal>
		>();
	});

	it('input type flows through the generic', () => {
		type Action = FlowAction<number, TestContext>;
		expectTypeOf<Parameters<Action>[0]>().toBeNumber();
	});

	it('context type flows through the generic', () => {
		type Action = FlowAction<string, TestContext>;
		expectTypeOf<Parameters<Action>[1]>().toEqualTypeOf<FlowApi<TestContext>>();
	});
});
