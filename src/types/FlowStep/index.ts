import type { StandardSchemaV1 } from '@standard-schema/spec';
import type { FlowAction } from '../FlowAction/index.js';

export type FlowStepDef<I, C extends Record<string, unknown>> = {
	readonly name: string;
	readonly input?: StandardSchemaV1<unknown, I>;
	readonly action: FlowAction<I, C>;
};
