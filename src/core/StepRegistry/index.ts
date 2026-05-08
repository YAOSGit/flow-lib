import type { FlowStepDef } from '../../types/index.js';

export class StepRegistry<C extends Record<string, unknown>> {
	private readonly steps: FlowStepDef<unknown, C>[] = [];

	add(step: FlowStepDef<unknown, C>): void {
		this.steps.push(step);
	}

	get(index: number): FlowStepDef<unknown, C> | undefined {
		return this.steps[index];
	}

	findIndex(name: string): number {
		return this.steps.findIndex((s) => s.name === name);
	}

	get count(): number {
		return this.steps.length;
	}
}
