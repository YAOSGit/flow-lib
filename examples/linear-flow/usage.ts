/**
 * Example usage of @yaos-git/flow-lib.
 *
 * This file demonstrates a simple linear flow with Zod validation
 * and immutable context updates.
 */

import { z } from 'zod';
import { createFlow } from '../../dist/index.js';

// ─── 1. Definition ──────────────────────────────────────────

const flow = createFlow({ count: 0 })
	.step('start', async (_, { step }) => {
		console.log('--- Starting Flow ---');
		return step.next(10);
	})
	.step('double', {
		input: z.number(),
		action: async (n: number, { step, context, updateContext }) => {
			console.log(`Doubling ${n}...`);

			// Context is immutable; updateContext returns a new snapshot
			updateContext({ count: context.count + 1 });

			return step.next(n * 2);
		},
	})
	.output(z.number());

// ─── 2. Execution ───────────────────────────────────────────

console.log('Running basic example...');
const result = await flow.run();

if (result.ok) {
	console.log('✔ Final Value:', result.data);
	// result.data is inferred as number here!
} else {
	console.error('✘ Flow Failed:', result.reason);
}

// ─── 3. Results ─────────────────────────────────────────────

console.log('Result:', JSON.stringify(result, null, 2));
