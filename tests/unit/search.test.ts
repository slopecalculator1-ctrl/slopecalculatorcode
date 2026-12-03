import { describe, expect, it } from 'vitest';
import { matchesSearch, normalizeQuery, queryWords } from '../../src/lib/search.js';

describe('normalizeQuery', () => {
	it('lowercases, trims and collapses whitespace', () => {
		expect(normalizeQuery('  Ramp   Slope ')).toBe('ramp slope');
	});

	it('returns an empty string for blank input', () => {
		expect(normalizeQuery('   ')).toBe('');
	});
});

describe('queryWords', () => {
	it('splits a query into words', () => {
		expect(queryWords('slope percentage')).toEqual(['slope', 'percentage']);
	});

	it('returns an empty array for a blank query', () => {
		expect(queryWords('')).toEqual([]);
		expect(queryWords('   ')).toEqual([]);
	});
});

describe('matchesSearch', () => {
	it('matches on a word in the name', () => {
		expect(
			matchesSearch('Ramp Slope Calculator', 'Check the slope of a ramp.', 'ramp'),
		).toBe(true);
	});

	it('matches on a word in the description only', () => {
		expect(
			matchesSearch('ADA Ramp Calculator', 'Check a ramp against the ADA maximum slope.', 'ADA'),
		).toBe(true);
	});

	it('is case-insensitive', () => {
		expect(
			matchesSearch('Golf Slope Calculator', 'Calculate a golf handicap differential.', 'GOLF'),
		).toBe(true);
	});

	it('requires every query word to match', () => {
		expect(
			matchesSearch(
				'Slope Percentage Calculator',
				'Convert a slope to a percent grade.',
				'slope degrees',
			),
		).toBe(false);
		expect(
			matchesSearch(
				'Slope Percentage Calculator',
				'Convert a slope to a percent grade.',
				'slope percent',
			),
		).toBe(true);
	});

	it('matches everything on an empty query', () => {
		expect(matchesSearch('Anything', 'Anything at all.', '')).toBe(true);
		expect(matchesSearch('Anything', 'Anything at all.', '   ')).toBe(true);
	});

	it('does not match an absent word', () => {
		expect(
			matchesSearch('Roof Pitch Calculator', 'Find roof pitch from rise and run.', 'golf'),
		).toBe(false);
	});
});
