/**
 * Example usage of @yaos-git/flow-lib lifecycle events.
 *
 * This file demonstrates how to use the .on('fail') event to intercept
 * errors and redirect the flow to a recovery handler.
 */

import { createFlow } from '../../dist/index.js';

// ─── 1. Flow Setup ──────────────────────────────────────────

const flow = createFlow({ retryCount: 0 })
	.step('flaky-step', async (_, { step }) => {
		console.log('--- Attempting flaky step ---');
		// Signal a failure manually
		return step.fail(new Error('DATABASE_OFFLINE'));
	})
	.step('process-data', async (data: unknown, { step }) => {
		console.log(`Processing recovered data: ${data}`);
		return step.next('Success!');
	});

// ─── 2. Event Interception ──────────────────────────────────

// The handler can manipulate context natively and jump to any step
flow.on('fail', async ({ error }, { step, context, updateContext }) => {
	if ((error as Error).message === 'DATABASE_OFFLINE') {
		console.log('[Event] DATABASE_OFFLINE detected, jumping to recovery...');
		console.log(`Recovering from error: ${(error as Error).message}`);
		updateContext({ retryCount: context.retryCount + 1 });

		// Redirect back to the main flow's processing step
		return step.jump('process-data', 'RECOVERED_VAL');
	}
	return undefined;
});

// ─── 3. Execution ───────────────────────────────────────────

console.log('Running custom events example...');
const result = await flow.run();
console.log('Final Result:', result);
