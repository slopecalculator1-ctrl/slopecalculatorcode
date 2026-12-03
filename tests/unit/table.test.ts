import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	analyzeTable,
	classifyTable,
	intervalSlopes,
	isCollinear,
	tablePointsFromNumbers,
	validateTable,
} from '../../src/lib/math/table.js';

function pt(x: number, y: number) {
	return { x: new Fraction(x), y: new Fraction(y) };
}

describe('intervalSlopes', () => {
	it('(1,3),(3,7),(5,11) -> interval slopes 2 and 2', () => {
		const intervals = intervalSlopes([pt(1, 3), pt(3, 7), pt(5, 11)]);
		expect(intervals).toHaveLength(2);
		expect(intervals[0].slope?.equals(new Fraction(2))).toBe(true);
		expect(intervals[1].slope?.equals(new Fraction(2))).toBe(true);
		expect(intervals[0].rise.equals(new Fraction(4))).toBe(true);
		expect(intervals[0].run.equals(new Fraction(2))).toBe(true);
	});

	it('non-collinear table has differing interval slopes', () => {
		const intervals = intervalSlopes([pt(1, 3), pt(3, 7), pt(5, 12)]);
		expect(intervals[0].slope?.equals(new Fraction(2))).toBe(true);
		expect(intervals[1].slope?.equals(new Fraction(5, 2))).toBe(true);
	});

	it('fractional interval slopes stay exact', () => {
		const intervals = intervalSlopes([pt(1, 2), pt(5, 5)]);
		expect(intervals[0].slope?.equals(new Fraction(3, 4))).toBe(true);
	});

	it('identical consecutive pair -> slope null, identical true', () => {
		const intervals = intervalSlopes([pt(2, 3), pt(2, 3), pt(4, 5)]);
		expect(intervals[0].slope).toBeNull();
		expect(intervals[0].identical).toBe(true);
		expect(intervals[0].vertical).toBe(false);
	});

	it('repeated x with different y -> slope null, vertical true', () => {
		const intervals = intervalSlopes([pt(3, 1), pt(3, 8)]);
		expect(intervals[0].slope).toBeNull();
		expect(intervals[0].vertical).toBe(true);
		expect(intervals[0].identical).toBe(false);
	});
});

describe('collinearity (§29 / P02 example)', () => {
	it('(1,3),(3,7),(5,11) -> constant m = 2', () => {
		const a = analyzeTable([pt(1, 3), pt(3, 7), pt(5, 11)]);
		expect(a.classification).toBe('constant');
		expect(a.collinear).toBe(true);
		expect(a.constantSlope?.equals(new Fraction(2))).toBe(true);
		expect(a.issues).toEqual([]);
		expect(isCollinear([pt(1, 3), pt(3, 7), pt(5, 11)])).toBe(true);
		expect(classifyTable([pt(1, 3), pt(3, 7), pt(5, 11)])).toBe('constant');
	});

	it('non-collinear table -> nonconstant, no constant slope', () => {
		const a = analyzeTable([pt(1, 3), pt(3, 7), pt(5, 12)]);
		expect(a.classification).toBe('nonconstant');
		expect(a.collinear).toBe(false);
		expect(a.constantSlope).toBeNull();
		expect(a.intervals[0].slope?.equals(new Fraction(2))).toBe(true);
		expect(a.intervals[1].slope?.equals(new Fraction(5, 2))).toBe(true);
		expect(isCollinear([pt(1, 3), pt(3, 7), pt(5, 12)])).toBe(false);
	});

	it('two points are always collinear (when distinct and non-vertical)', () => {
		const a = analyzeTable([pt(0, 0), pt(4, 2)]);
		expect(a.classification).toBe('constant');
		expect(a.constantSlope?.equals(new Fraction(1, 2))).toBe(true);
	});
});

describe('validateTable / classification edge cases', () => {
	it('identical pairs -> no slope', () => {
		const points = [pt(2, 3), pt(2, 3)];
		expect(classifyTable(points)).toBe('identical');
		expect(validateTable(points)).toEqual({
			ok: false,
			code: 'identical-pair',
			key: 'table.identical-pair',
			message:
				'Two rows contain identical points, so no unique line (and no slope) is determined.',
		});
		const a = analyzeTable(points);
		expect(a.collinear).toBe(false);
		expect(a.constantSlope).toBeNull();
	});

	it('repeated x with different y -> vertical classification', () => {
		const points = [pt(3, 1), pt(3, 8)];
		expect(classifyTable(points)).toBe('vertical');
		const v = validateTable(points);
		expect(v.ok).toBe(false);
		if (!v.ok) expect(v.code).toBe('vertical-interval');
		expect(analyzeTable(points).constantSlope).toBeNull();
	});

	it('empty table -> empty; one row -> too-few', () => {
		expect(classifyTable([])).toBe('empty');
		expect(classifyTable([pt(1, 2)])).toBe('too-few');
		expect(validateTable([]).ok).toBe(false);
		if (!validateTable([]).ok) {
			expect(validateTable([])).toMatchObject({ code: 'empty' });
		}
		const one = validateTable([pt(1, 2)]);
		expect(one.ok).toBe(false);
		if (!one.ok) expect(one.code).toBe('too-few');
	});

	it('valid constant table passes validation', () => {
		expect(validateTable([pt(1, 3), pt(3, 7), pt(5, 11)])).toEqual({ ok: true });
	});

	it('nonconstant table passes validation (it is valid input, just not one line)', () => {
		// A non-collinear table is not an input error: the finding is
		// "no single constant slope", reported by analyzeTable.
		expect(validateTable([pt(1, 3), pt(3, 7), pt(5, 12)])).toEqual({ ok: true });
		expect(classifyTable([pt(1, 3), pt(3, 7), pt(5, 12)])).toBe('nonconstant');
	});
});

describe('tablePointsFromNumbers', () => {
	it('converts [x, y] pairs to exact Fraction points', () => {
		const points = tablePointsFromNumbers([
			[1, 3],
			[3, 7],
			[5, 11],
		]);
		expect(analyzeTable(points).constantSlope?.equals(new Fraction(2))).toBe(true);
		expect(tablePointsFromNumbers([[0.5, 0.25]])[0].x.equals(new Fraction(1, 2))).toBe(true);
	});
});
