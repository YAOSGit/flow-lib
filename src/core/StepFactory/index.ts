import type {
	AgainSignal,
	FailSignal,
	FlowSignal,
	HaltSignal,
	JumpSignal,
	NextSignal,
	StepFactory,
} from '../../types/index.js';

export function makeStepFactory(): StepFactory {
	return {
		next: <T>(data: T): NextSignal<T> => ({ type: 'next', data }),
		jump: <T>(target: string, data: T): JumpSignal<T> => ({
			type: 'jump',
			target,
			data,
		}),
		halt: (reason: string): HaltSignal => ({ type: 'halt', reason }),
		fail: (error: unknown): FailSignal => ({ type: 'fail', error }),
		again: (error?: unknown): AgainSignal => ({ type: 'again', error }),
	} satisfies StepFactory;
}

export function isFlowSignal(value: unknown): value is FlowSignal {
	return (
		typeof value === 'object' &&
		value !== null &&
		'type' in value &&
		typeof (value as Record<string, unknown>).type === 'string'
	);
}
