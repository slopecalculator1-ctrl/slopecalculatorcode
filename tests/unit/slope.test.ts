import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	classifySlope,
	percentToSlope,
	slopeFromPoints,
	slopeFromRiseRun,
	slopeToPercent,
} from '../../src/lib/math/slope.js';

function point(x: number, y: number) {
	return { x: new Fraction(x), y: new Fraction(y) };
}

describe('slopeFromPoints', () => {
	it('(2,3),(6,11) -> slope 2', () => {
		const r = slopeFromPoints(point(2, 3), point(6, 11));
		expect(r.kind).toBe('positive');
		expect(r.rise.equals(new Fraction(8))).toBe(true);
		expect(r.run.equals(new Fraction(4))).toBe(true);
		expect(r.slope?.equals(new Fraction(2))).toBe(true);
		expect(r.decimal).toBe(2);
		expect(r.percent).toBe(200);
		expect(r.classification).toBe('Positive slope');
	});

	it('(1,5),(4,-1) -> slope -2', () => {
		const r = slopeFromPoints(point(1, 5), point(4, -1));
		expect(r.kind).toBe('negative');
		expect(r.rise.equals(new Fraction(-6))).toBe(true);
		expect(r.run.equals(new Fraction(3))).toBe(true);
		expect(r.slope?.equals(new Fraction(-2))).toBe(true);
		expect(r.decimal).toBe(-2);
		expect(r.classification).toBe('Negative slope');
	});

	it('(1,2),(5,5) -> slope 3/4', () => {
		const r = slopeFromPoints(point(1, 2), point(5, 5));
		expect(r.kind).toBe('positive');
		expect(r.slope?.equals(new Fraction(3, 4))).toBe(true);
		expect(r.decimal).toBe(0.75);
		expect(r.percent).toBe(75);
	});

	it('(2,4),(7,4) -> slope 0 (horizontal)', () => {
		const r = slopeFromPoints(point(2, 4), point(7, 4));
		expect(r.kind).toBe('zero');
		expect(r.rise.equals(new Fraction(0))).toBe(true);
		expect(r.run.equals(new Fraction(5))).toBe(true);
		expect(r.slope?.equals(new Fraction(0))).toBe(true);
		expect(r.decimal).toBe(0);
		expect(r.percent).toBe(0);
		expect(r.signedAngleDeg).toBe(0);
		expect(r.classification).toBe('Zero slope');
	});

	it('(3,1),(3,8) -> undefined slope (vertical)', () => {
		const r = slopeFromPoints(point(3, 1), point(3, 8));
		expect(r.kind).toBe('undefined');
		expect(r.slope).toBeNull();
		expect(r.decimal).toBeNull();
		expect(r.percent).toBeNull();
		expect(r.signedAngleDeg).toBeNull();
		expect(r.classification).toBe('Undefined slope');
	});

	it('identical points -> no unique line', () => {
		const r = slopeFromPoints(point(2, 3), point(2, 3));
		expect(r.kind).toBe('identical');
		expect(r.slope).toBeNull();
		expect(r.decimal).toBeNull();
		expect(r.percent).toBeNull();
		expect(r.signedAngleDeg).toBeNull();
		expect(r.classification).toBe('No unique line');
	});
});

describe('slopeFromRiseRun', () => {
	it('rise 5 / run 20 -> slope 1/4, 25%', () => {
		const r = slopeFromRiseRun(new Fraction(5), new Fraction(20));
		expect(r.kind).toBe('positive');
		expect(r.slope?.equals(new Fraction(1, 4))).toBe(true);
		expect(r.percent).toBe(25);
	});

	it('rise 0 / run 0 -> identical', () => {
		const r = slopeFromRiseRun(new Fraction(0), new Fraction(0));
		expect(r.kind).toBe('identical');
		expect(r.classification).toBe('No unique line');
	});

	it('rise 4 / run 0 -> undefined', () => {
		const r = slopeFromRiseRun(new Fraction(4), new Fraction(0));
		expect(r.kind).toBe('undefined');
		expect(r.slope).toBeNull();
	});
});

describe('classifySlope', () => {
	it('maps each kind to its classification string', () => {
		expect(classifySlope(new Fraction(2), 'positive')).toBe('Positive slope');
		expect(classifySlope(new Fraction(-2), 'negative')).toBe('Negative slope');
		expect(classifySlope(new Fraction(0), 'zero')).toBe('Zero slope');
		expect(classifySlope(null, 'undefined')).toBe('Undefined slope');
		expect(classifySlope(null, 'identical')).toBe('No unique line');
	});
});

describe('slopeToPercent / percentToSlope', () => {
	it('slope -0.4 -> -40%', () => {
		expect(
			slopeToPercent(Fraction.fromDecimalString('-0.4')).equals(
				new Fraction(-40),
			),
		).toBe(true);
	});

	it('slope 1.5 -> 150%', () => {
		expect(
			slopeToPercent(Fraction.fromDecimalString('1.5')).equals(
				new Fraction(150),
			),
		).toBe(true);
	});

	it('round-trips percent <-> slope', () => {
		for (const m of [
			new Fraction(2),
			new Fraction(-2, 5),
			new Fraction(3, 2),
			new Fraction(0),
			new Fraction(1, 3),
		]) {
			expect(percentToSlope(slopeToPercent(m)).equals(m)).toBe(true);
		}
		for (const p of [new Fraction(25), new Fraction(-40), new Fraction(150)]) {
			expect(slopeToPercent(percentToSlope(p)).equals(p)).toBe(true);
		}
	});
});
