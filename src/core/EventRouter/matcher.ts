import picomatch from 'picomatch';

export type EventMatchFn = (category: string, ...segments: string[]) => boolean;

export function createEventMatcher(pattern: string): EventMatchFn {
	const parts = pattern.split(':');
	const category = parts[0] ?? '';
	const globs = parts.slice(1);

	// Normalize top-level pipe alternation (a|b) to picomatch brace syntax ({a,b})
	const normalizeGlob = (g: string): string => {
		// Only convert if pipe is at the top level (not inside parens)
		if (g.includes('|') && !g.includes('(')) {
			return `{${g.replace(/\|/g, ',')}}`;
		}
		return g;
	};

	// Compile picomatch matchers for each glob segment
	const matchers = globs.map((g) => picomatch(normalizeGlob(g)));

	return (eventCategory: string, ...segments: string[]): boolean => {
		if (eventCategory !== category) return false;
		// Base event (no globs) matches all segments
		if (matchers.length === 0) return true;
		// Each glob must match its corresponding segment
		return matchers.every((m, i) => {
			const seg = segments[i];
			return seg !== undefined && m(seg);
		});
	};
}
