/**
 * Example usage of @yaos-git/flow-lib flow composition.
 *
 * This file demonstrates composing flows via subFlow.run(),
 * allowing for reusable components with their own encapsulation.
 */

import { createFlow } from '../../dist/index.js';

// ─── 1. Subflow Logic ───────────────────────────────────────

const formatterFlow = createFlow({}).step(
	'format',
	async (n: number, { step }) => {
		console.log(`Formatting ${n} in subflow...`);
		return step.next(`FORMATTED_${n}`);
	},
);

// ─── 2. Main Logic ──────────────────────────────────────────

const flow = createFlow({}).step('main', async (_, { step }) => {
	console.log('--- Main flow starting ---');

	// Awaiting a subflow execution
	const sub = await formatterFlow.run(42);

	if (!sub.ok) {
		return step.fail((sub as any).error ?? new Error(sub.reason));
	}

	console.log(`Subflow returned: ${sub.data}`);
	return step.next(`Final value: ${sub.data}`);
});

// ─── 3. Execution ───────────────────────────────────────────

console.log('Running composition example...');
const result = await flow.run();
console.log('Final Result:', result);
