import type { StandardSchemaV1 } from '@standard-schema/spec';

export class FlowValidationError extends Error {
	readonly issues: ReadonlyArray<StandardSchemaV1.Issue>;
	constructor(issues: ReadonlyArray<StandardSchemaV1.Issue>) {
		super(`Validation failed: ${issues.map((i) => i.message).join(', ')}`);
		this.name = 'FlowValidationError';
		this.issues = issues;
	}
}
