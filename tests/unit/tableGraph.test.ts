/**
 * tableGraph.test.ts — unit tests for the slope-from-table page
 * view model (P02, §29 rows).
 *
 * The engine itself (table.ts) is tested in table.test.ts; these tests
 * cover the page layer: row parsing, the view model, and the worked
 * steps the page shows.
 */
import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	buildTableViewModel,
	parseTableRows,
	tableSteps,
	type TableRowInput,
} from '../../src/lib/calculators/tableGraphCalculator.js';

function rows(pairs: [number, number][]): TableRowInput[] {
	return pairs.map(([x, y]) => ({ x: String(x), y: String(y) }));
}

describe('parseTableRows', () => {
	it('parses valid rows into exact points', () => {
		const parsed = parseTableRows(rows([[1, 3], [3, 7], [5, 11]]));
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.points).toHaveLength(3);
		expect(parsed.points[0]?.x.equals(new Fraction(1))).toBe(true);
		expect(parsed.points[2]?.y.equals(new Fraction(11))).toBe(true);
	});

	it('parses fraction inputs exactly', () => {
		const parsed = parseTableRows([
			{ x: '1/2', y: '0' },
			{ x: '3/2', y: '1' },
		]);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.points[0]?.x.equals(new Fraction(1, 2))).toBe(true);
	});

	it('skips rows with both cells blank', () => {
		const parsed = parseTableRows([
			{ x: '1', y: '3' },
			{ x: '', y: '' },
			{ x: '3', y: '7' },
		]);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.points).toHaveLength(2);
	});

	it('a row with only one cell filled is a validation error', () => {
		const parsed = parseTableRows([
			{ x: '1', y: '3' },
			{ x: '3', y: '' },
		]);
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.message).toContain('Row 2');
	});

	it('non-numeric input is a validation error', () => {
		const parsed = parseTableRows([
			{ x: '1', y: '3' },
			{ x: 'abc', y: '7' },
		]);
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.message).toContain('Row 2');
		expect(parsed.message).toContain('Enter a valid numerical value.');
	});

	it('fraction with a zero denominator is a validation error (§29)', () => {
		const parsed = parseTableRows([
			{ x: '1/0', y: '3' },
			{ x: '3', y: '7' },
		]);
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.message).toContain('The denominator of a fraction cannot be zero.');
	});
});

describe('buildTableViewModel (§29 / P02 example)', () => {
	it('(1,3),(3,7),(5,11) -> constant m = 2, y = 2x + 1', () => {
		const model = buildTableViewModel(rows([[1, 3], [3, 7], [5, 11]]), 0, 1);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		expect(model.analysis.classification).toBe('constant');
		expect(model.analysis.collinear).toBe(true);
		expect(model.analysis.constantSlope?.equals(new Fraction(2))).toBe(true);
		expect(model.line?.slopeIntercept).toBe('y = 2x + 1');
		expect(model.selected.slope?.equals(new Fraction(2))).toBe(true);
	});

	it('(2,3),(6,11) selected pair -> slope 2 (§29)', () => {
		const model = buildTableViewModel(rows([[2, 3], [6, 11]]), 0, 1);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		expect(model.selected.slope?.equals(new Fraction(2))).toBe(true);
		expect(model.analysis.classification).toBe('constant');
	});

	it('non-collinear table -> nonconstant, no single slope', () => {
		const model = buildTableViewModel(rows([[1, 3], [3, 7], [5, 12]]), 0, 1);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		expect(model.analysis.classification).toBe('nonconstant');
		expect(model.analysis.collinear).toBe(false);
		expect(model.analysis.constantSlope).toBeNull();
		expect(model.line).toBeNull();
		// The selected pair still has its own slope (2).
		expect(model.selected.slope?.equals(new Fraction(2))).toBe(true);
	});

	it('repeated x with different y -> vertical interval', () => {
		const model = buildTableViewModel(rows([[3, 1], [3, 8]]), 0, 1);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		expect(model.analysis.classification).toBe('vertical');
		expect(model.selected.kind).toBe('undefined');
		expect(model.selected.slope).toBeNull();
	});

	it('identical rows -> no unique line (§29)', () => {
		const model = buildTableViewModel(rows([[2, 3], [2, 3]]), 0, 1);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		expect(model.analysis.classification).toBe('identical');
		expect(model.selected.kind).toBe('identical');
		expect(model.selected.slope).toBeNull();
	});

	it('horizontal table -> constant slope 0', () => {
		const model = buildTableViewModel(rows([[0, 5], [2, 5], [4, 5]]), 0, 1);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		expect(model.analysis.classification).toBe('constant');
		expect(model.analysis.constantSlope?.equals(new Fraction(0))).toBe(true);
		expect(model.line?.slopeIntercept).toBe('y = 5');
	});

	it('empty table -> incomplete state (§29)', () => {
		const model = buildTableViewModel([], 0, 1);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.status).toBe('empty');
		expect(model.message).toContain('Enter at least two points');
	});

	it('one point -> incomplete state', () => {
		const model = buildTableViewModel(rows([[1, 3]]), 0, 1);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.status).toBe('empty');
	});

	it('non-numeric row -> validation error (§29)', () => {
		const model = buildTableViewModel(
			[
				{ x: '1', y: '3' },
				{ x: 'x', y: '7' },
			],
			0,
			1,
		);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.status).toBe('invalid');
		expect(model.message).toContain('Enter a valid numerical value.');
	});
});

describe('tableSteps', () => {
	it('collinear example steps state m = 2 and y = 2x + 1', () => {
		const model = buildTableViewModel(rows([[1, 3], [3, 7], [5, 11]]), 0, 1);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		const steps = tableSteps(
			model.analysis,
			model.points,
			0,
			1,
			model.selected,
		);
		expect(steps[0]?.title).toBe('Step 1: Read the points from the table');
		expect(steps.map((s) => s.title).join(' ')).toContain('Step 2:');
		const text = JSON.stringify(steps);
		expect(text).toContain('y = 2x + 1');
		expect(text).toContain('Constant slope: m = 2');
	});

	it('non-collinear steps report no single constant slope', () => {
		const model = buildTableViewModel(rows([[1, 3], [3, 7], [5, 12]]), 0, 1);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		const steps = tableSteps(
			model.analysis,
			model.points,
			0,
			1,
			model.selected,
		);
		expect(JSON.stringify(steps)).toContain('No single constant slope.');
	});
});
