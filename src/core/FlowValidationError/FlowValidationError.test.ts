import { describe, expect, it } from 'vitest';
import { FlowValidationError } from './index.js';

describe('FlowValidationError', () => {
	it('is an instance of Error', () => {
		const err = new FlowValidationError([{ message: 'bad', path: [] }]);
		expect(err).toBeInstanceOf(Error);
	});

	it('has name FlowValidationError', () => {
		const err = new FlowValidationError([{ message: 'bad', path: [] }]);
		expect(err.name).toBe('FlowValidationError');
	});

	it('formats message from issues', () => {
		const err = new FlowValidationError([
			{ message: 'too short', path: ['name'] },
			{ message: 'required', path: ['email'] },
		]);
		expect(err.message).toBe('Validation failed: too short, required');
	});

	it('exposes readonly issues array', () => {
		const issues = [{ message: 'fail', path: [] }];
		const err = new FlowValidationError(issues);
		expect(err.issues).toEqual(issues);
	});

	it('handles empty issues array', () => {
		const err = new FlowValidationError([]);
		expect(err.message).toBe('Validation failed: ');
		expect(err.issues).toEqual([]);
	});
});
