import { describe, expectTypeOf, it } from 'vitest';
import type {
	AgainSignal,
	FailSignal,
	FlowSignal,
	HaltSignal,
	JumpSignal,
	NextSignal,
} from './index.js';

describe('NextSignal', () => {
	it('carries typed data', () => {
		expectTypeOf<NextSignal<number>>().toMatchTypeOf<{
			type: 'next';
			data: number;
		}>();
	});

	it('defaults generic to unknown', () => {
		expectTypeOf<NextSignal>().toEqualTypeOf<NextSignal<unknown>>();
	});

	it('type is readonly', () => {
		expectTypeOf<NextSignal<string>['type']>().toEqualTypeOf<'next'>();
	});

	it('data is readonly', () => {
		expectTypeOf<NextSignal<string>['data']>().toBeString();
	});
});

describe('JumpSignal', () => {
	it('carries target and typed data', () => {
		expectTypeOf<JumpSignal<string>>().toMatchTypeOf<{
			type: 'jump';
			target: string;
			data: string;
		}>();
	});

	it('target is a string', () => {
		expectTypeOf<JumpSignal<number>['target']>().toBeString();
	});

	it('defaults generic to unknown', () => {
		expectTypeOf<JumpSignal>().toEqualTypeOf<JumpSignal<unknown>>();
	});
});

describe('HaltSignal', () => {
	it('carries a reason string', () => {
		expectTypeOf<HaltSignal>().toMatchTypeOf<{
			type: 'halt';
			reason: string;
		}>();
	});

	it('type is halt', () => {
		expectTypeOf<HaltSignal['type']>().toEqualTypeOf<'halt'>();
	});

	it('reason is a string', () => {
		expectTypeOf<HaltSignal['reason']>().toBeString();
	});
});

describe('FailSignal', () => {
	it('carries an unknown error', () => {
		expectTypeOf<FailSignal>().toMatchTypeOf<{
			type: 'fail';
			error: unknown;
		}>();
	});

	it('type is fail', () => {
		expectTypeOf<FailSignal['type']>().toEqualTypeOf<'fail'>();
	});

	it('error is unknown', () => {
		expectTypeOf<FailSignal['error']>().toBeUnknown();
	});
});

describe('AgainSignal', () => {
	it('has type again', () => {
		expectTypeOf<AgainSignal>().toMatchTypeOf<{ type: 'again' }>();
	});

	it('error is optional', () => {
		expectTypeOf<AgainSignal>().toMatchTypeOf<{
			type: 'again';
			error?: unknown;
		}>();
	});

	it('type is again', () => {
		expectTypeOf<AgainSignal['type']>().toEqualTypeOf<'again'>();
	});
});

describe('FlowSignal', () => {
	it('is a union that includes NextSignal', () => {
		expectTypeOf<NextSignal<string>>().toMatchTypeOf<FlowSignal<string>>();
	});

	it('is a union that includes JumpSignal', () => {
		expectTypeOf<JumpSignal<string>>().toMatchTypeOf<FlowSignal<string>>();
	});

	it('is a union that includes HaltSignal', () => {
		expectTypeOf<HaltSignal>().toMatchTypeOf<FlowSignal>();
	});

	it('is a union that includes FailSignal', () => {
		expectTypeOf<FailSignal>().toMatchTypeOf<FlowSignal>();
	});

	it('is a union that includes AgainSignal', () => {
		expectTypeOf<AgainSignal>().toMatchTypeOf<FlowSignal>();
	});

	it('defaults generic to unknown', () => {
		expectTypeOf<FlowSignal>().toEqualTypeOf<FlowSignal<unknown>>();
	});

	it('does not include BackSignal or RetrySignal', () => {
		type Names = FlowSignal['type'];
		expectTypeOf<Names>().toEqualTypeOf<
			'next' | 'jump' | 'halt' | 'fail' | 'again'
		>();
	});
});
