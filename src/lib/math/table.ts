/**
 * table.ts — helpers for the slope-from-table page (P02).
 *
 * Given an ordered list of points (a table's X/Y rows), the consecutive
 * interval slopes are mᵢ = (yᵢ₊₁ − yᵢ) / (xᵢ₊₁ − xᵢ), computed in exact
 * Fraction arithmetic. A table is collinear when every interval slope
 * is defined and equal as an exact fraction; then that common value is
 * the table's single constant slope.
 *
 * Special intervals:
 * - Identical consecutive pairs (same x and same y): no slope at all —
 *   the pair does not determine a direction.
 * - Repeated x with different y: a vertical interval, slope undefined.
 *
 * Pure functions, no DOM. Nothing here throws for well-formed input:
 * empty or too-short tables are reported through the result values.
 */
import { Fraction } from './fraction.js';
import type { Point } from './types.js';

export type TableClassification =
	| 'empty'
	| 'too-few'
	| 'identical'
	| 'vertical'
	| 'constant'
	| 'nonconstant';

export interface IntervalSlope {
	/** Index of the interval: between points[i] and points[i + 1]. */
	index: number;
	from: Point;
	to: Point;
	rise: Fraction;
	run: Fraction;
	/** Exact interval slope; null for identical or vertical intervals. */
	slope: Fraction | null;
	/** True when from and to are the same point. */
	identical: boolean;
	/** True when run is zero but rise is not (vertical interval). */
	vertical: boolean;
}

export interface TableAnalysis {
	/** Overall classification of the table. */
	classification: TableClassification;
	/** Per-interval slopes, in row order (empty for < 2 points). */
	intervals: IntervalSlope[];
	/**
	 * True when every interval slope is defined and all are equal as
	 * exact fractions. False for vertical/identical intervals and for
	 * tables with fewer than 2 points.
	 */
	collinear: boolean;
	/**
	 * The single constant slope when collinear; null otherwise
	 * (including vertical tables, where no finite slope exists).
	 */
	constantSlope: Fraction | null;
	/** Human-readable findings, e.g. which rows are identical/vertical. */
	issues: string[];
}

export type TableValidation =
	| { ok: true }
	| {
			ok: false;
			code: 'empty' | 'too-few' | 'identical-pair' | 'vertical-interval';
			/** Stable namespaced lookup key for the shared-errors
			 *  catalogue (src/i18n/errors/<locale>.json), e.g.
			 *  'table.identical-pair'. */
			key: string;
			message: string;
	  };

/** Build a Point list from plain [x, y] number pairs (decimal-exact). */
export function tablePointsFromNumbers(
	rows: ReadonlyArray<readonly [number, number]>,
): Point[] {
	return rows.map(([x, y]) => ({
		x: Fraction.fromDecimalString(String(x)),
		y: Fraction.fromDecimalString(String(y)),
	}));
}

/** Consecutive interval slopes for the points, in row order. */
export function intervalSlopes(points: readonly Point[]): IntervalSlope[] {
	const intervals: IntervalSlope[] = [];
	for (let i = 0; i + 1 < points.length; i++) {
		const from = points[i];
		const to = points[i + 1];
		const rise = to.y.sub(from.y);
		const run = to.x.sub(from.x);
		const identical = rise.isZero() && run.isZero();
		const vertical = !identical && run.isZero();
		intervals.push({
			index: i,
			from,
			to,
			rise,
			run,
			slope: identical || vertical ? null : rise.div(run),
			identical,
			vertical,
		});
	}
	return intervals;
}

/**
 * True when the points lie on a single non-vertical straight line:
 * at least 2 points, every interval slope defined, and all interval
 * slopes equal as exact fractions.
 */
export function isCollinear(points: readonly Point[]): boolean {
	return analyzeTable(points).collinear;
}

/** Classify a table: empty / too-few / identical / vertical / constant / nonconstant. */
export function classifyTable(points: readonly Point[]): TableClassification {
	return analyzeTable(points).classification;
}

/**
 * Full analysis of a table: interval slopes, collinearity, the
 * constant slope when one exists, and human-readable issues.
 */
export function analyzeTable(points: readonly Point[]): TableAnalysis {
	if (points.length === 0) {
		return {
			classification: 'empty',
			intervals: [],
			collinear: false,
			constantSlope: null,
			issues: ['The table is empty. Enter at least two points.'],
		};
	}
	if (points.length < 2) {
		return {
			classification: 'too-few',
			intervals: [],
			collinear: false,
			constantSlope: null,
			issues: ['Enter at least two points to find a slope.'],
		};
	}
	const intervals = intervalSlopes(points);
	const issues: string[] = [];
	for (const interval of intervals) {
		if (interval.identical) {
			issues.push(
				`Rows ${interval.index + 1} and ${interval.index + 2} are identical points, so they have no slope.`,
			);
		} else if (interval.vertical) {
			issues.push(
				`Rows ${interval.index + 1} and ${interval.index + 2} share the same x value, so that interval is vertical and its slope is undefined.`,
			);
		}
	}
	if (intervals.some((interval) => interval.identical)) {
		return {
			classification: 'identical',
			intervals,
			collinear: false,
			constantSlope: null,
			issues,
		};
	}
	if (intervals.some((interval) => interval.vertical)) {
		return {
			classification: 'vertical',
			intervals,
			collinear: false,
			constantSlope: null,
			issues,
		};
	}
	const first = intervals[0].slope as Fraction;
	const collinear = intervals.every(
		(interval) => interval.slope !== null && interval.slope.equals(first),
	);
	if (collinear) {
		return {
			classification: 'constant',
			intervals,
			collinear: true,
			constantSlope: first,
			issues,
		};
	}
	return {
		classification: 'nonconstant',
		intervals,
		collinear: false,
		constantSlope: null,
		issues: [
			...issues,
			'The interval slopes are not all equal, so the points do not lie on a single straight line and there is no one constant slope.',
		],
	};
}

/**
 * Validation for a table submitted to find a single slope. Ok only
 * when the table has at least two points, no identical consecutive
 * pairs, and no vertical interval — i.e. exactly when a single finite
 * slope can be reported. Use analyzeTable() when the nuanced
 * classification (constant vs nonconstant vs vertical) is needed
 * instead of a pass/fail.
 */
export function validateTable(points: readonly Point[]): TableValidation {
	if (points.length === 0) {
		return { ok: false, code: 'empty', key: 'table.empty', message: 'The table is empty. Enter at least two points.' };
	}
	if (points.length < 2) {
		return { ok: false, code: 'too-few', key: 'table.too-few', message: 'Enter at least two points to find a slope.' };
	}
	const intervals = intervalSlopes(points);
	if (intervals.some((interval) => interval.identical)) {
		return {
			ok: false,
			code: 'identical-pair',
			key: 'table.identical-pair',
			message: 'Two rows contain identical points, so no unique line (and no slope) is determined.',
		};
	}
	if (intervals.some((interval) => interval.vertical)) {
		return {
			ok: false,
			code: 'vertical-interval',
			key: 'table.vertical-interval',
			message: 'Two rows share the same x value, so that interval is vertical and its slope is undefined.',
		};
	}
	return { ok: true };
}
