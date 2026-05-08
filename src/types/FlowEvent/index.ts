import type { FlowApi } from '../FlowAction/index.js';
import type { FlowSignal } from '../FlowSignal/index.js';

// ─── Payload Types ──────────────────────────────────────────

export type StartPayload = { readonly input: unknown };
export type StepPayload = { readonly name: string; readonly input: unknown };
export type SignalPayload = {
	readonly step: string;
	readonly signal: FlowSignal;
};
export type TransitionPayload = {
	readonly from: string;
	readonly to: string;
	readonly data: unknown;
};
export type HaltPayload = { readonly reason: string };
export type FailPayload = { readonly error: unknown };
export type ErrorPayload = { readonly error: unknown; readonly step: string };
export type FinishPayload =
	| { readonly type: 'success'; readonly data: unknown }
	| { readonly type: 'halt'; readonly reason: string }
	| { readonly type: 'fail'; readonly error: unknown }
	| { readonly type: 'error'; readonly error: unknown; readonly step: string };
export type CustomPayload = { readonly event: string; readonly data?: unknown };

// ─── Event Pattern Union ────────────────────────────────────

export type FlowEvent =
	| 'start'
	| 'step'
	| `step:${string}`
	| 'signal'
	| `signal:${string}`
	| `signal:${string}:${string}`
	| 'next'
	| `next:${string}`
	| 'jump'
	| `jump:${string}`
	| 'transition'
	| `transition:${string}`
	| 'halt'
	| 'fail'
	| 'error'
	| 'finish'
	| 'custom'
	| `custom:${string}`;

// ─── Payload Inference ──────────────────────────────────────
// IMPORTANT: Two-segment signal branch MUST appear before one-segment.

export type EventPayload<E extends string> = E extends 'start'
	? StartPayload
	: E extends 'step' | `step:${string}`
		? StepPayload
		: E extends `signal:${string}:${string}`
			? SignalPayload
			: E extends 'signal' | `signal:${string}`
				? SignalPayload
				: E extends 'next' | `next:${string}`
					? TransitionPayload
					: E extends 'jump' | `jump:${string}`
						? TransitionPayload
						: E extends 'transition' | `transition:${string}`
							? TransitionPayload
							: E extends 'halt'
								? HaltPayload
								: E extends 'fail'
									? FailPayload
									: E extends 'error'
										? ErrorPayload
										: E extends 'finish'
											? FinishPayload
											: E extends 'custom' | `custom:${string}`
												? CustomPayload
												: never;

// ─── Handler ────────────────────────────────────────────────

export type FlowEventHandler<P, C extends Record<string, unknown>> = (
	payload: P,
	api: FlowApi<C>,
) => FlowSignal | undefined | Promise<FlowSignal | undefined>;
