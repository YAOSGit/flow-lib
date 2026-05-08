import type { FlowApi, FlowSignal, FlowStepDef } from '../../types/index.js';
import { FlowValidationError } from '../FlowValidationError/index.js';

export class StepResolver<C extends Record<string, unknown>> {
	async resolve(
		step: FlowStepDef<unknown, C>,
		input: unknown,
		api: FlowApi<C>,
	): Promise<FlowSignal> {
		let validated = input;
		if (step.input) {
			const result = await step.input['~standard'].validate(input);
			if ('issues' in result && result.issues) {
				throw new FlowValidationError(result.issues);
			}
			validated = result.value;
		}
		return await step.action(validated, api);
	}
}
