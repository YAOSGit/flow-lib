import { describe, expect, it } from 'vitest';
import { createEventMatcher } from './matcher.js';

describe('createEventMatcher', () => {
	it('matches exact base events', () => {
		const match = createEventMatcher('step');
		expect(match('step')).toBe(true);
		expect(match('step', 'validate')).toBe(true); // base matches all
		expect(match('next')).toBe(false);
	});

	it('matches parameterized step events with globs', () => {
		const match = createEventMatcher('step:validate-*');
		expect(match('step', 'validate-user')).toBe(true);
		expect(match('step', 'validate-email')).toBe(true);
		expect(match('step', 'process-user')).toBe(false);
	});

	it('matches alternation patterns', () => {
		const match = createEventMatcher('step:validate-(user|email)');
		expect(match('step', 'validate-user')).toBe(true);
		expect(match('step', 'validate-email')).toBe(true);
		expect(match('step', 'validate-phone')).toBe(false);
	});

	it('matches top-level alternation with pipe', () => {
		const match = createEventMatcher('step:validate-user|process-user');
		expect(match('step', 'validate-user')).toBe(true);
		expect(match('step', 'process-user')).toBe(true);
		expect(match('step', 'validate-email')).toBe(false);
	});

	it('matches signal two-level globs', () => {
		const match = createEventMatcher('signal:next:validate-*');
		expect(match('signal', 'next', 'validate-user')).toBe(true);
		expect(match('signal', 'next', 'process-user')).toBe(false);
		expect(match('signal', 'jump', 'validate-user')).toBe(false);
	});

	it('matches signal wildcard on both segments', () => {
		const match = createEventMatcher('signal:*:process-*');
		expect(match('signal', 'next', 'process-data')).toBe(true);
		expect(match('signal', 'halt', 'process-data')).toBe(true);
		expect(match('signal', 'next', 'validate-data')).toBe(false);
	});

	it('matches signal single-segment glob', () => {
		const match = createEventMatcher('signal:(next|jump)');
		expect(match('signal', 'next')).toBe(true);
		expect(match('signal', 'jump')).toBe(true);
		expect(match('signal', 'halt')).toBe(false);
	});

	it('matches custom event globs', () => {
		const match = createEventMatcher('custom:audit-*');
		expect(match('custom', 'audit-start')).toBe(true);
		expect(match('custom', 'audit-end')).toBe(true);
		expect(match('custom', 'log-start')).toBe(false);
	});

	it('base event with no segments matches everything', () => {
		const match = createEventMatcher('signal');
		expect(match('signal')).toBe(true);
		expect(match('signal', 'next')).toBe(true);
		expect(match('signal', 'next', 'validate')).toBe(true);
	});
});
