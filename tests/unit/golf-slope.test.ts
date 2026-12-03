import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	computeCourseHandicap,
	computeDifferential,
} from '../../src/lib/calculators/golfSlopeCalculator.js';
import { slopeRatingLabel } from '../../src/lib/graphing/slopeGauge.js';

function f(n: number): Fraction {
	return new Fraction(n);
}

function dec(s: string): Fraction {
	return Fraction.fromDecimalString(s);
}

describe('computeDifferential', () => {
	it('score 85, rating 72.0, slope 130 -> differential 11.3', () => {
		const outcome = computeDifferential(f(85), dec('72.0'), f(130));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('11.3');
		const byLabel = (label: string) =>
			outcome.result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Score − Course rating')).toBe('13');
		expect(byLabel('Slope rating')).toContain('130');
		expect(byLabel('Slope rating')).toContain('Above Average');
		expect(byLabel('Unrounded differential')).toBe('11.3');
		expect(outcome.result.slopeRating).toBe(130);
	});

	it('a score below the course rating gives a negative differential', () => {
		const outcome = computeDifferential(f(68), f(72), f(113));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('-4');
	});

	it('slope rating 113 leaves the difference unchanged', () => {
		const outcome = computeDifferential(f(80), f(72), f(113));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('8');
	});

	it('slope rating below 55 -> not ok', () => {
		const outcome = computeDifferential(f(85), dec('72.0'), f(54));
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('55 to 155');
	});

	it('slope rating above 155 -> not ok', () => {
		const outcome = computeDifferential(f(85), dec('72.0'), f(156));
		expect(outcome.ok).toBe(false);
	});

	it('slope ratings 55 and 155 are accepted', () => {
		expect(computeDifferential(f(85), dec('72.0'), f(55)).ok).toBe(true);
		expect(computeDifferential(f(85), dec('72.0'), f(155)).ok).toBe(true);
	});

	it('a zero or negative score -> not ok', () => {
		const outcome = computeDifferential(f(0), dec('72.0'), f(130));
		expect(outcome.ok).toBe(false);
	});
});

describe('computeCourseHandicap', () => {
	it('HI 18.2, slope 130, rating 72.0, par 72 -> course handicap 21 (unrounded 20.94)', () => {
		const outcome = computeCourseHandicap(dec('18.2'), f(130), dec('72.0'), f(72));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('21');
		const byLabel = (label: string) =>
			outcome.result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Course handicap (unrounded)')).toBe('20.94');
		expect(byLabel('Course rating − Par')).toBe('0');
	});

	it('course rating above par raises the handicap', () => {
		const outcome = computeCourseHandicap(f(10), f(113), dec('73.5'), f(72));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		// 10 × 1 + 1.5 = 11.5 -> rounds to 12.
		expect(outcome.result.primary).toBe('12');
	});

	it('invalid slope rating -> not ok', () => {
		const outcome = computeCourseHandicap(dec('18.2'), f(200), dec('72.0'), f(72));
		expect(outcome.ok).toBe(false);
	});
});

describe('slopeRatingLabel', () => {
	it('labels the USGA bands', () => {
		expect(slopeRatingLabel(55)).toBe('Very Easy');
		expect(slopeRatingLabel(89)).toBe('Very Easy');
		expect(slopeRatingLabel(95)).toBe('Below Average');
		expect(slopeRatingLabel(113)).toBe('Average');
		expect(slopeRatingLabel(130)).toBe('Above Average');
		expect(slopeRatingLabel(150)).toBe('Very Difficult');
	});
});
