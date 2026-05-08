export type NextSignal<T = unknown> = {
	readonly type: 'next';
	readonly data: T;
};
export type JumpSignal<T = unknown> = {
	readonly type: 'jump';
	readonly target: string;
	readonly data: T;
};
export type HaltSignal = { readonly type: 'halt'; readonly reason: string };
export type FailSignal = { readonly type: 'fail'; readonly error: unknown };
export type AgainSignal = { readonly type: 'again'; readonly error?: unknown };

export type FlowSignal<T = unknown> =
	| NextSignal<T>
	| JumpSignal<T>
	| HaltSignal
	| FailSignal
	| AgainSignal;
