import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	lineFromPoints,
	lineFromSlopePoint,
	parallelSlope,
	parseEquation,
	parsedEquationToLine,
	perpendicularSlope,
} from '../../src/lib/math/equation.js';
import type { Point } from '../../src/lib/math/types.js';

function pt(x: number, y: number): Point {
	return { x: new Fraction(x), y: new Fraction(y) };
}

describe('lineFromSlopePoint', () => {
	it('slope 3 through (2, 7) gives y = 3x + 1', () => {
		const line = lineFromSlopePoint(new Fraction(3), pt(2, 7));
		expect(line.slopeIntercept).toBe('y = 3x + 1');
		expect(line.slope?.equals(new Fraction(3))).toBe(true);
		expect(line.yIntercept?.equals(new Fraction(1))).toBe(true);
		expect(line.xIntercept?.equals(new Fraction(-1, 3))).toBe(true);
		expect(line.standard).toBe('3x − y = −1');
		expect(line.pointSlope).toBe('y − 7 = 3(x − 2)');
	});
});

describe('parseEquation', () => {
	it('accepts slope-intercept forms', () => {
		for (const raw of ['y = 2x − 1', 'y=2x-1']) {
			const parsed = parseEquation(raw);
			expect(parsed.ok).toBe(true);
			if (parsed.ok) {
				expect(parsed.equation.kind).toBe('slope-intercept');
				if (parsed.equation.kind === 'slope-intercept') {
					expect(parsed.equation.slope.equals(new Fraction(2))).toBe(true);
					expect(parsed.equation.intercept.equals(new Fraction(-1))).toBe(
						true,
					);
				}
			}
		}
	});

	it('accepts a fractional coefficient: y = -1/2x + 3', () => {
		const parsed = parseEquation('y = -1/2x + 3');
		expect(parsed.ok).toBe(true);
		if (parsed.ok && parsed.equation.kind === 'slope-intercept') {
			expect(parsed.equation.slope.equals(new Fraction(-1, 2))).toBe(true);
			expect(parsed.equation.intercept.equals(new Fraction(3))).toBe(true);
		} else {
			throw new Error('Expected a slope-intercept equation.');
		}
	});

	it('accepts a decimal coefficient: y = 0.5x + 3', () => {
		const parsed = parseEquation('y = 0.5x + 3');
		expect(parsed.ok).toBe(true);
		if (parsed.ok && parsed.equation.kind === 'slope-intercept') {
			expect(parsed.equation.slope.equals(new Fraction(1, 2))).toBe(true);
			expect(parsed.equation.intercept.equals(new Fraction(3))).toBe(true);
		} else {
			throw new Error('Expected a slope-intercept equation.');
		}
	});

	it('accepts a horizontal line: y = 5', () => {
		const parsed = parseEquation('y = 5');
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(parsed.equation.kind).toBe('horizontal');
			if (parsed.equation.kind === 'horizontal') {
				expect(parsed.equation.y.equals(new Fraction(5))).toBe(true);
			}
		}
		const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
		expect(line?.slopeIntercept).toBe('y = 5');
		expect(line?.standard).toBe('y = 5');
		expect(line?.slope?.equals(new Fraction(0))).toBe(true);
	});

	it('accepts a vertical line: x = 4', () => {
		const parsed = parseEquation('x = 4');
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(parsed.equation.kind).toBe('vertical');
			if (parsed.equation.kind === 'vertical') {
				expect(parsed.equation.x.equals(new Fraction(4))).toBe(true);
			}
		}
	});

	it('accepts standard forms with implicit coefficients', () => {
		const standard = parseEquation('2x + 4y = 12');
		expect(standard.ok).toBe(true);
		if (standard.ok && standard.equation.kind === 'standard') {
			expect(standard.equation.a.equals(new Fraction(2))).toBe(true);
			expect(standard.equation.b.equals(new Fraction(4))).toBe(true);
			expect(standard.equation.c.equals(new Fraction(12))).toBe(true);
		} else {
			throw new Error('Expected a standard-form equation.');
		}

		const implicit = parseEquation('x + y = 3');
		expect(implicit.ok).toBe(true);
		if (implicit.ok && implicit.equation.kind === 'standard') {
			expect(implicit.equation.a.equals(new Fraction(1))).toBe(true);
			expect(implicit.equation.b.equals(new Fraction(1))).toBe(true);
			expect(implicit.equation.c.equals(new Fraction(3))).toBe(true);
		} else {
			throw new Error('Expected a standard-form equation.');
		}

		const negative = parseEquation('-x + 2y = 1');
		expect(negative.ok).toBe(true);
		if (negative.ok && negative.equation.kind === 'standard') {
			expect(negative.equation.a.equals(new Fraction(-1))).toBe(true);
			expect(negative.equation.b.equals(new Fraction(2))).toBe(true);
			expect(negative.equation.c.equals(new Fraction(1))).toBe(true);
		} else {
			throw new Error('Expected a standard-form equation.');
		}
	});

	it('accepts point-slope form: y − 5 = 3(x − 2)', () => {
		const parsed = parseEquation('y − 5 = 3(x − 2)');
		expect(parsed.ok).toBe(true);
		if (parsed.ok && parsed.equation.kind === 'slope-intercept') {
			expect(parsed.equation.slope.equals(new Fraction(3))).toBe(true);
			expect(parsed.equation.intercept.equals(new Fraction(-1))).toBe(true);
		} else {
			throw new Error('Expected a slope-intercept equation.');
		}
		const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
		expect(line?.slopeIntercept).toBe('y = 3x − 1');
	});

	it('rejects "y = x + " and "hello"', () => {
		for (const raw of ['y = x + ', 'hello']) {
			const parsed = parseEquation(raw);
			expect(parsed.ok).toBe(false);
			if (!parsed.ok) {
				expect(parsed.error.code).toBe('invalid');
				expect(parsed.error.message).toBe(
					'Enter a valid equation, for example y = 2x + 1.',
				);
			}
		}
	});
});

describe('parsedEquationToLine', () => {
	it('2x + 4y = 12 gives y = −0.5x + 3', () => {
		const parsed = parseEquation('2x + 4y = 12');
		expect(parsed.ok).toBe(true);
		const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
		expect(line?.slopeIntercept).toBe('y = −0.5x + 3');
		expect(line?.slope?.equals(new Fraction(-1, 2))).toBe(true);
		expect(line?.yIntercept?.equals(new Fraction(3))).toBe(true);
		expect(line?.standard).toBe('x + 2y = 6');
	});

	it('2x = 8 gives the vertical line x = 4', () => {
		const parsed = parseEquation('2x = 8');
		expect(parsed.ok).toBe(true);
		const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
		expect(line?.standard).toBe('x = 4');
		expect(line?.slopeIntercept).toBeNull();
		expect(line?.pointSlope).toBeNull();
		expect(line?.slope).toBeNull();
		expect(line?.yIntercept).toBeNull();
		expect(line?.xIntercept?.equals(new Fraction(4))).toBe(true);
	});

	it('0x + 0y = 0 is degenerate-all and has no line', () => {
		const parsed = parseEquation('0x + 0y = 0');
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(parsed.equation.kind).toBe('degenerate-all');
			expect(parsedEquationToLine(parsed.equation)).toBeNull();
		}
	});

	it('0x + 0y = 5 is degenerate-none and has no line', () => {
		const parsed = parseEquation('0x + 0y = 5');
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(parsed.equation.kind).toBe('degenerate-none');
			expect(parsedEquationToLine(parsed.equation)).toBeNull();
		}
	});
});

describe('parallelSlope / perpendicularSlope', () => {
	it('perpendicular to slope 2 is −1/2', () => {
		const result = perpendicularSlope(new Fraction(2), false);
		expect(result.isVertical).toBe(false);
		expect(result.slope?.equals(new Fraction(-1, 2))).toBe(true);
	});

	it('perpendicular to a horizontal line (m = 0) is vertical', () => {
		const result = perpendicularSlope(new Fraction(0), false);
		expect(result.isVertical).toBe(true);
		expect(result.slope).toBeNull();
	});

	it('perpendicular to a vertical line is horizontal with slope 0', () => {
		const result = perpendicularSlope(null, true);
		expect(result.isVertical).toBe(false);
		expect(result.slope?.equals(new Fraction(0))).toBe(true);
	});

	it('parallel keeps the slope, and vertical stays vertical', () => {
		const kept = parallelSlope(new Fraction(2), false);
		expect(kept.isVertical).toBe(false);
		expect(kept.slope?.equals(new Fraction(2))).toBe(true);
		const vertical = parallelSlope(null, true);
		expect(vertical.isVertical).toBe(true);
		expect(vertical.slope).toBeNull();
	});
});

describe('lineFromPoints', () => {
	it('identical points give null', () => {
		expect(lineFromPoints(pt(2, 3), pt(2, 3))).toBeNull();
	});

	it('(1, 3) and (4, 9) give y = 2x + 1', () => {
		const line = lineFromPoints(pt(1, 3), pt(4, 9));
		expect(line?.slopeIntercept).toBe('y = 2x + 1');
		expect(line?.pointSlope).toBe('y − 3 = 2(x − 1)');
		expect(line?.standard).toBe('2x − y = −1');
		expect(line?.slope?.equals(new Fraction(2))).toBe(true);
		expect(line?.yIntercept?.equals(new Fraction(1))).toBe(true);
		expect(line?.xIntercept?.equals(new Fraction(-1, 2))).toBe(true);
	});

	it('a vertical line has no slope-intercept or point-slope form', () => {
		const line = lineFromPoints(pt(3, 1), pt(3, 5));
		expect(line?.standard).toBe('x = 3');
		expect(line?.slopeIntercept).toBeNull();
		expect(line?.pointSlope).toBeNull();
		expect(line?.slope).toBeNull();
		expect(line?.yIntercept).toBeNull();
		expect(line?.xIntercept?.equals(new Fraction(3))).toBe(true);
	});

	it('a horizontal line has slope 0 and no single x-intercept', () => {
		const line = lineFromPoints(pt(1, 4), pt(5, 4));
		expect(line?.slopeIntercept).toBe('y = 4');
		expect(line?.standard).toBe('y = 4');
		expect(line?.slope?.equals(new Fraction(0))).toBe(true);
		expect(line?.yIntercept?.equals(new Fraction(4))).toBe(true);
		expect(line?.xIntercept).toBeNull();
	});

	it('the line y = 0 has no single x-intercept', () => {
		const line = lineFromPoints(pt(0, 0), pt(1, 0));
		expect(line?.slopeIntercept).toBe('y = 0');
		expect(line?.xIntercept).toBeNull();
	});
});
