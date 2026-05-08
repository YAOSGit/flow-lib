import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { FlowApi, FlowStepDef } from '../../types/index.js';
import { FlowValidationError } from '../FlowValidationError/index.js';
import { StepResolver } from './index.js';

function mockApi(): FlowApi<Record<string, unknown>> {
	return {
		step: {
			next: <T>(data: T) => ({ type: 'next' as const, data }),
			jump: <T>(target: string, data: T) => ({
				type: 'jump' as const,
				target,
				data,
			}),
			halt: (reason: string) => ({ type: 'halt' as const, reason }),
			fail: (error: unknown) => ({ type: 'fail' as const, error }),
			again: (error?: unknown) => ({ type: 'again' as const, error }),
		},
		context: Object.freeze({}),
		updateContext: (patch) => Object.freeze({ ...patch }),
		emit: vi.fn(),
	};
}

describe('StepResolver', () => {
	it('validates input via Standard Schema and passes to action', async () => {
		const resolver = new StepResolver();
		const action = vi.fn().mockReturnValue({ type: 'next', data: 'ok' });
		const step: FlowStepDef<string, Record<string, unknown>> = {
			name: 'test-step',
			input: z.string(),
			action,
		};

		const api = mockApi();
		const signal = await resolver.resolve(
			step as FlowStepDef<unknown, Record<string, unknown>>,
			'hello',
			api,
		);

		expect(action).toHaveBeenCalledWith('hello', api);
		expect(signal).toEqual({ type: 'next', data: 'ok' });
	});

	it('throws FlowValidationError on invalid input', async () => {
		const resolver = new StepResolver();
		const action = vi.fn();
		const step: FlowStepDef<string, Record<string, unknown>> = {
			name: 'test-step',
			input: z.string(),
			action,
		};

		const api = mockApi();
		await expect(
			resolver.resolve(
				step as FlowStepDef<unknown, Record<string, unknown>>,
				123,
				api,
			),
		).rejects.toThrow(FlowValidationError);
		expect(action).not.toHaveBeenCalled();
	});

	it('passes input directly when no schema defined', async () => {
		const resolver = new StepResolver();
		const action = vi.fn().mockReturnValue({ type: 'next', data: 'ok' });
		const step: FlowStepDef<unknown, Record<string, unknown>> = {
			name: 'test-step',
			action,
		};

		const api = mockApi();
		await resolver.resolve(step, { raw: true }, api);

		expect(action).toHaveBeenCalledWith({ raw: true }, api);
	});

	it('FlowValidationError has issues array', async () => {
		const resolver = new StepResolver();
		const step: FlowStepDef<string, Record<string, unknown>> = {
			name: 'test-step',
			input: z.string(),
			action: vi.fn(),
		};

		const api = mockApi();
		try {
			await resolver.resolve(
				step as FlowStepDef<unknown, Record<string, unknown>>,
				42,
				api,
			);
			expect.unreachable('should have thrown');
		} catch (err) {
			expect(err).toBeInstanceOf(FlowValidationError);
			const validationErr = err as FlowValidationError;
			expect(validationErr.issues.length).toBeGreaterThan(0);
			expect(validationErr.issues[0]?.message).toBeDefined();
		}
	});

	it('handles async actions', async () => {
		const resolver = new StepResolver();
		const step: FlowStepDef<number, Record<string, unknown>> = {
			name: 'async-step',
			input: z.number(),
			action: async (input, api) => {
				await new Promise((r) => setTimeout(r, 5));
				return api.step.next(input * 2);
			},
		};

		const api = mockApi();
		const signal = await resolver.resolve(
			step as FlowStepDef<unknown, Record<string, unknown>>,
			5,
			api,
		);

		expect(signal).toEqual({ type: 'next', data: 10 });
	});
});
