/**
 * search.ts — pure, locale-ready matching for the calculator search box.
 *
 * Matching is word-based and case-insensitive: every word of the query
 * must appear somewhere in the entry's name + description. The haystack
 * comes from the rendered text, so a translated page searches its own
 * language with no extra work — only the box's UI strings need translating.
 */

/** Lowercase, collapse whitespace and trim, so "  Ramp  Slope " matches "ramp slope". */
export function normalizeQuery(query: string): string {
	return query.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Split a query into its words; a blank query gives no words. */
export function queryWords(query: string): string[] {
	const normalized = normalizeQuery(query);
	return normalized === '' ? [] : normalized.split(' ');
}

/**
 * Does an entry match the query? Every query word must occur in the
 * name or the description. An empty query matches everything.
 */
export function matchesSearch(name: string, description: string, query: string): boolean {
	const words = queryWords(query);
	if (words.length === 0) return true;
	const haystack = `${name} ${description}`.toLowerCase();
	return words.every((word) => haystack.includes(word));
}
