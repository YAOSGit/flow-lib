import type {
	AgainSignal,
	FailSignal,
	FlowSignal,
	HaltSignal,
	JumpSignal,
	NextSignal,
} from '../FlowSignal/index.js';

export type FlowContext<C extends Record<string, unknown>> = Readonly<C>;

export type StepFactory = {
	readonly next: <T>(data: T) => NextSignal<T>;
	readonly jump: <T>(target: string, data: T) => JumpSignal<T>;
	readonly halt: (reason: string) => HaltSignal;
	readonly fail: (error: unknown) => FailSignal;
	readonly again: (error?: unknown) => AgainSignal;
};

export type FlowApi<C extends Record<string, unknown>> = {
	readonly step: StepFactory;
	readonly context: FlowContext<C>;
	readonly updateContext: (patch: Partial<C>) => FlowContext<C>;
	readonly emit: (
		event: string,
		data?: unknown,
	) => Promise<FlowSignal | undefined>;
};

export type FlowAction<I, C extends Record<string, unknown>> = (
	input: I,
	api: FlowApi<C>,
) => FlowSignal | Promise<FlowSignal>;
