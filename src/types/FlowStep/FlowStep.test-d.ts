import type { StandardSchemaV1 } from '@standard-schema/spec';
import { describe, expectTypeOf, it } from 'vitest';
import type { FlowAction } from '../FlowAction/index.js';
import type { FlowStepDef } from './index.js';

type TestCtx = { count: number };

describe('FlowStepDef', () => {
	it('has name and action', () => {
		expectTypeOf<FlowStepDef<string, TestCtx>>().toMatchTypeOf<{
			readonly name: string;
			readonly action: FlowAction<string, TestCtx>;
		}>();
	});

	it('name is a string', () => {
		expectTypeOf<FlowStepDef<string, TestCtx>['name']>().toBeString();
	});

	it('action matches the FlowAction type', () => {
		expectTypeOf<FlowStepDef<string, TestCtx>['action']>().toEqualTypeOf<
			FlowAction<string, TestCtx>
		>();
	});

	it('input is StandardSchemaV1<unknown, I> | undefined', () => {
		expectTypeOf<FlowStepDef<unknown, TestCtx>['input']>().toEqualTypeOf<
			StandardSchemaV1<unknown, unknown> | undefined
		>();
	});

	it('does not have a kind field', () => {
		expectTypeOf<FlowStepDef<unknown, TestCtx>>().not.toHaveProperty('kind');
	});

	it('input type flows through to the action', () => {
		type Def = FlowStepDef<number, TestCtx>;
		expectTypeOf<Def['action']>().toEqualTypeOf<FlowAction<number, TestCtx>>();
	});

	it('context type flows through to the action', () => {
		type AltCtx = { name: string };
		type Def = FlowStepDef<string, AltCtx>;
		expectTypeOf<Def['action']>().toEqualTypeOf<FlowAction<string, AltCtx>>();
	});
});
