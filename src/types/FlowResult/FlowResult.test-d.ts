import { describe, expectTypeOf, it } from 'vitest';
import type { FlowResult } from './index.js';

describe('FlowResult', () => {
	it('is a discriminated union on ok', () => {
		expectTypeOf<FlowResult<number>>().toMatchTypeOf<
			{ ok: true; data: number } | { ok: false; reason: string }
		>();
	});

	it('success variant has typed data', () => {
		type Success = Extract<FlowResult<string>, { ok: true }>;
		expectTypeOf<Success['data']>().toBeString();
	});

	it('success variant does not have reason', () => {
		type Success = Extract<FlowResult<string>, { ok: true }>;
		expectTypeOf<Success['reason']>().toEqualTypeOf<never>();
	});

	it('failure variant has reason string', () => {
		type Failure = Extract<FlowResult<string>, { ok: false }>;
		expectTypeOf<Failure['reason']>().toBeString();
	});

	it('failure variant does not have data', () => {
		type Failure = Extract<FlowResult<string>, { ok: false }>;
		expectTypeOf<Failure['data']>().toEqualTypeOf<never>();
	});

	it('failure variant has optional error', () => {
		type Failure = Extract<FlowResult<string>, { ok: false }>;
		expectTypeOf<Failure['error']>().toEqualTypeOf<unknown | undefined>();
	});

	it('defaults generic to unknown', () => {
		expectTypeOf<FlowResult>().toEqualTypeOf<FlowResult<unknown>>();
	});

	it('ok is boolean discriminator', () => {
		expectTypeOf<FlowResult['ok']>().toEqualTypeOf<boolean>();
	});
});
