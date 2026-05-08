import type { FlowApi } from '../../types/FlowAction/index.js';
import type {
	EventPayload,
	FlowEvent,
	FlowEventHandler,
} from '../../types/FlowEvent/index.js';
import type { FlowSignal } from '../../types/FlowSignal/index.js';
import { createEventMatcher, type EventMatchFn } from './matcher.js';

type RegisteredHandler<C extends Record<string, unknown>> = {
	readonly matchFn: EventMatchFn;
	readonly handler: FlowEventHandler<unknown, C>;
};

export class EventRouter<C extends Record<string, unknown>> {
	private readonly handlers: RegisteredHandler<C>[] = [];

	on<E extends FlowEvent>(
		event: E,
		handler: FlowEventHandler<EventPayload<E>, C>,
	): void {
		this.handlers.push({
			matchFn: createEventMatcher(event),
			handler: handler as FlowEventHandler<unknown, C>,
		});
	}

	async emit(
		category: string,
		payload: unknown,
		api: FlowApi<C>,
		...segments: string[]
	): Promise<FlowSignal | undefined> {
		let lastSignal: FlowSignal | undefined;

		for (const { matchFn, handler } of this.handlers) {
			if (matchFn(category, ...segments)) {
				const result = await handler(payload, api);
				if (result !== undefined) {
					lastSignal = result;
				}
			}
		}

		return lastSignal;
	}
}
