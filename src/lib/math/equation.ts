/**
 * equation.ts — line equations: build them from points/slope, and parse
 * user-entered equations with a small restricted parser (never eval()).
 *
 * Display conventions:
 * - The Unicode minus sign − (U+2212) is used in every rendered string,
 *   with spaces around "=" and around "+" / "−" between terms.
 * - A coefficient of 1 is omitted ("y = x + 1", "2x − y = −1"); −1 is
 *   shown as "−x" / "−y".
 * - Non-integer slope/intercept coefficients are shown as a terminating
 *   decimal when the fraction has one ("−1/2" -> "−0.5"), and as an exact
 *   fraction otherwise ("1/3" stays "1/3"). Standard form always uses
 *   integers.
 * - A vertical line has no slope-intercept or point-slope form (null);
 *   a horizontal line has no single x-intercept (null). The line y = 0
 *   also reports xIntercept null: every point on it is an x-intercept,
 *   so there is no single value to report.
 */
import { Fraction } from './fraction.js';
import { parseNumber } from './parse.js';
import { slopeFromPoints } from './slope.js';
import type { LineEquation, ParseError, Point } from './types.js';

/** Unicode minus sign (U+2212), used in every rendered equation string. */
const MINUS = '−';

export type ParsedEquation =
	| { kind: 'slope-intercept'; slope: Fraction; intercept: Fraction }
	| { kind: 'horizontal'; y: Fraction }
	| { kind: 'vertical'; x: Fraction }
	| { kind: 'standard'; a: Fraction; b: Fraction; c: Fraction }
	| { kind: 'degenerate-all' }
	| { kind: 'degenerate-none' };

export type EquationParseOutcome =
	| { ok: true; equation: ParsedEquation }
	| { ok: false; error: ParseError };

const INVALID_MESSAGE = 'Enter a valid equation, for example y = 2x + 1.';

function invalidOutcome(): EquationParseOutcome {
	return { ok: false, error: { code: 'invalid', key: 'equation.invalid', message: INVALID_MESSAGE } };
}

// ---------- Display helpers ----------

/** Fraction.toString() with the ASCII hyphen replaced by the Unicode minus. */
function display(f: Fraction): string {
	return f.toString().replace('-', MINUS);
}

/**
 * Exact decimal expansion of `f` when it terminates (the reduced
 * denominator has only 2s and 5s as prime factors), otherwise null.
 */
function toTerminatingDecimal(f: Fraction): string | null {
	let den = f.denominator;
	let twos = 0;
	let fives = 0;
	while (den % 2n === 0n) {
		den /= 2n;
		twos++;
	}
	while (den % 5n === 0n) {
		den /= 5n;
		fives++;
	}
	if (den !== 1n) return null;
	const k = Math.max(twos, fives);
	const scale = 10n ** BigInt(k);
	const absNum = f.numerator < 0n ? -f.numerator : f.numerator;
	const scaled =
		absNum * 2n ** BigInt(k - twos) * 5n ** BigInt(k - fives);
	const intPart = scaled / scale;
	const fracPart = scaled % scale;
	let out = intPart.toString();
	if (k > 0 && fracPart !== 0n) {
		out += `.${fracPart.toString().padStart(k, '0').replace(/0+$/, '')}`;
	}
	return f.numerator < 0n ? `${MINUS}${out}` : out;
}

/** Terminating decimal when one exists, otherwise the exact fraction. */
function displayCoefficient(f: Fraction): string {
	return toTerminatingDecimal(f) ?? display(f);
}

function slopeInterceptString(m: Fraction, b: Fraction): string {
	if (m.isZero()) return `y = ${displayCoefficient(b)}`;
	let mPart: string;
	if (m.equals(new Fraction(1))) {
		mPart = 'x';
	} else if (m.equals(new Fraction(-1))) {
		mPart = `${MINUS}x`;
	} else {
		mPart = `${displayCoefficient(m)}x`;
	}
	if (b.isZero()) return `y = ${mPart}`;
	const bPart = b.isNegative()
		? ` ${MINUS} ${displayCoefficient(b.abs())}`
		: ` + ${displayCoefficient(b)}`;
	return `y = ${mPart}${bPart}`;
}

function pointSlopeString(m: Fraction, p: Point): string {
	const left = p.y.isZero()
		? 'y'
		: p.y.isNegative()
			? `y + ${display(p.y.abs())}`
			: `y ${MINUS} ${display(p.y)}`;
	let coef: string;
	if (m.equals(new Fraction(1))) {
		coef = '';
	} else if (m.equals(new Fraction(-1))) {
		coef = MINUS;
	} else {
		coef = displayCoefficient(m);
	}
	const xPart = p.x.isZero()
		? '(x)'
		: p.x.isNegative()
			? `(x + ${display(p.x.abs())})`
			: `(x ${MINUS} ${display(p.x)})`;
	return `${left} = ${coef}${xPart}`;
}

function gcdBigInt(a: bigint, b: bigint): bigint {
	let x = a < 0n ? -a : a;
	let y = b < 0n ? -b : b;
	while (y !== 0n) {
		const t = x % y;
		x = y;
		y = t;
	}
	return x;
}

function lcmBigInt(a: bigint, b: bigint): bigint {
	if (a === 0n || b === 0n) return 0n;
	return (a / gcdBigInt(a, b)) * b;
}

/**
 * Standard form Ax + By = C with integer coefficients, A >= 0, and
 * gcd(|A|, |B|, |C|) = 1. Horizontal lines render as "y = 5".
 */
function standardString(m: Fraction, b: Fraction): string {
	if (m.isZero()) return `y = ${displayCoefficient(b)}`;
	// A = m, B = −1, C = −b; scale by the common denominator to integers.
	const den = lcmBigInt(m.denominator, b.denominator);
	let aInt = m.numerator * (den / m.denominator);
	let bInt = -den;
	let cInt = -b.numerator * (den / b.denominator);
	const g = gcdBigInt(gcdBigInt(aInt, bInt), cInt);
	aInt /= g;
	bInt /= g;
	cInt /= g;
	if (aInt < 0n) {
		aInt = -aInt;
		bInt = -bInt;
		cInt = -cInt;
	}
	const term = (coef: bigint, variable: string): string => {
		const abs = coef < 0n ? -coef : coef;
		return abs === 1n ? variable : `${abs.toString()}${variable}`;
	};
	const aTerm = aInt < 0n ? `${MINUS}${term(aInt, 'x')}` : term(aInt, 'x');
	const bTerm =
		bInt < 0n ? ` ${MINUS} ${term(bInt, 'y')}` : ` + ${term(bInt, 'y')}`;
	const right = cInt < 0n ? `${MINUS}${(-cInt).toString()}` : cInt.toString();
	return `${aTerm}${bTerm} = ${right}`;
}

// ---------- Line construction ----------

function buildLine(args: {
	slope: Fraction | null;
	yIntercept: Fraction | null;
	anchor: Point | null;
	verticalX: Fraction | null;
}): LineEquation {
	if (args.verticalX !== null) {
		return {
			slopeIntercept: null,
			standard: `x = ${display(args.verticalX)}`,
			pointSlope: null,
			slope: null,
			yIntercept: null,
			xIntercept: args.verticalX,
		};
	}
	const m = args.slope as Fraction;
	const b = args.yIntercept as Fraction;
	// x-intercept is −b/m when the slope is non-zero. A horizontal line
	// has no x-intercept, and for y = 0 every point is an intercept, so
	// that case is also reported as null (infinitely many, not one).
	const xIntercept = m.isZero() ? null : b.neg().div(m);
	return {
		slopeIntercept: slopeInterceptString(m, b),
		standard: standardString(m, b),
		pointSlope:
			args.anchor === null ? null : pointSlopeString(m, args.anchor),
		slope: m,
		yIntercept: b,
		xIntercept,
	};
}

/** The line through two points, or null when the points are identical. */
export function lineFromPoints(a: Point, b: Point): LineEquation | null {
	const s = slopeFromPoints(a, b);
	if (s.kind === 'identical') return null;
	if (s.kind === 'undefined') {
		return buildLine({
			slope: null,
			yIntercept: null,
			anchor: null,
			verticalX: a.x,
		});
	}
	const m = s.slope as Fraction;
	const yIntercept = a.y.sub(m.mul(a.x));
	return buildLine({
		slope: m,
		yIntercept,
		anchor: a,
		verticalX: null,
	});
}

/** The line with slope `m` through point `p`. */
export function lineFromSlopePoint(m: Fraction, p: Point): LineEquation {
	const b = p.y.sub(m.mul(p.x));
	return buildLine({ slope: m, yIntercept: b, anchor: p, verticalX: null });
}

/** The line y = mx + b. */
export function lineFromSlopeIntercept(m: Fraction, b: Fraction): LineEquation {
	return buildLine({
		slope: m,
		yIntercept: b,
		anchor: { x: new Fraction(0), y: b },
		verticalX: null,
	});
}

// ---------- Equation parsing (restricted parser, no eval) ----------

interface LinearSide {
	x: Fraction;
	y: Fraction;
	c: Fraction;
}

/**
 * Parse one side of an equation as a linear expression in x and y:
 * a sum of terms, each an optional signed number, an optional signed
 * number times x or y, or a bare x or y. Returns null when the side is
 * not such an expression. Parentheses and other variables are rejected.
 */
function parseLinearSide(s: string): LinearSide | null {
	const text = s.replace(/\s+/g, '');
	if (text === '') return null;
	const termTexts = text.match(/[+-]?[^+-]+/g);
	if (termTexts === null || termTexts.join('') !== text) return null;
	let x = new Fraction(0);
	let y = new Fraction(0);
	let c = new Fraction(0);
	for (const rawTerm of termTexts) {
		let sign = 1;
		let body = rawTerm;
		if (body.startsWith('+')) {
			body = body.slice(1);
		} else if (body.startsWith('-')) {
			sign = -1;
			body = body.slice(1);
		}
		if (body === '') return null;
		const last = body[body.length - 1];
		if (last === 'x' || last === 'y') {
			const numText = body.slice(0, -1);
			let coef: Fraction;
			if (numText === '') {
				coef = new Fraction(1);
			} else {
				const parsed = parseNumber(numText);
				if (!parsed.ok) return null;
				coef = parsed.value;
			}
			if (sign === -1) coef = coef.neg();
			if (last === 'x') x = x.add(coef);
			else y = y.add(coef);
		} else {
			const parsed = parseNumber(body);
			if (!parsed.ok) return null;
			c = c.add(sign === -1 ? parsed.value.neg() : parsed.value);
		}
	}
	return { x, y, c };
}

/**
 * Parse an equation into a structured form. Accepted:
 * - slope-intercept: "y = 2x − 1", "y=2x-1", "y = -1/2x + 3",
 *   "y = 0.5x + 3", "y = 5" (horizontal)
 * - vertical: "x = 4"
 * - standard: "2x + 4y = 12", "2x = 8", "x + y = 3", "-x + 2y = 1"
 * - point-slope: "y − 5 = 3(x − 2)" (converted to slope-intercept)
 * - degenerate: "0x + 0y = 0" (degenerate-all), "0x + 0y = 5"
 *   (degenerate-none)
 * ASCII hyphen-minus and Unicode minus − are both accepted, spaces are
 * optional, and an omitted coefficient means 1. Anything else is
 * rejected as invalid.
 *
 * Note on degenerate equations: they parse successfully to the
 * degenerate kinds (so the caller can explain them); they are not parse
 * errors. parsedEquationToLine() returns null for them, and the message
 * "This equation does not represent a unique straight line." is the
 * caller-facing wording for that case.
 */
export function parseEquation(raw: string): EquationParseOutcome {
	if (raw.trim() === '') {
		return {
			ok: false,
			error: { code: 'empty', key: 'equation.empty', message: INVALID_MESSAGE },
		};
	}
	// Normalise Unicode minus so parseNumber and the term splitter below
	// only ever see the ASCII hyphen-minus.
	const normalized = raw.replace(/−/g, '-').trim();
	const parts = normalized.split('=');
	if (parts.length !== 2) return invalidOutcome();
	const lhs = parts[0].trim();
	const rhs = parts[1].trim();
	if (lhs === '' || rhs === '') return invalidOutcome();

	// Point-slope form: "y − 5 = 3(x − 2)".
	const psLhs = /^y\s*([+-])\s*(.+)$/.exec(lhs);
	if (psLhs !== null && rhs.includes('(')) {
		const y0Parsed = parseNumber(psLhs[2]);
		if (!y0Parsed.ok) return invalidOutcome();
		// "y − 5" means the point's y is 5; "y + 5" means it is −5.
		const y0 =
			psLhs[1] === '+' ? y0Parsed.value.neg() : y0Parsed.value;
		const psRhs = /^([+-]?[^()]*)\(\s*x\s*([+-])\s*(.+)\)$/.exec(rhs);
		if (psRhs === null) return invalidOutcome();
		const coefText = psRhs[1].trim();
		let m: Fraction;
		if (coefText === '' || coefText === '+') {
			m = new Fraction(1);
		} else if (coefText === '-') {
			m = new Fraction(-1);
		} else {
			const coefParsed = parseNumber(coefText);
			if (!coefParsed.ok) return invalidOutcome();
			m = coefParsed.value;
		}
		const x0Parsed = parseNumber(psRhs[3]);
		if (!x0Parsed.ok) return invalidOutcome();
		// "(x − 2)" means the point's x is 2; "(x + 2)" means it is −2.
		const x0 =
			psRhs[2] === '+' ? x0Parsed.value.neg() : x0Parsed.value;
		const b = y0.sub(m.mul(x0));
		return {
			ok: true,
			equation: m.isZero()
				? { kind: 'horizontal', y: b }
				: { kind: 'slope-intercept', slope: m, intercept: b },
		};
	}

	// Slope-intercept / horizontal: "y = ...".
	if (lhs === 'y') {
		const side = parseLinearSide(rhs);
		if (side === null || !side.y.isZero()) return invalidOutcome();
		return {
			ok: true,
			equation: side.x.isZero()
				? { kind: 'horizontal', y: side.c }
				: {
						kind: 'slope-intercept',
						slope: side.x,
						intercept: side.c,
					},
		};
	}

	// Vertical: "x = 4".
	if (lhs === 'x') {
		const parsed = parseNumber(rhs);
		if (!parsed.ok) return invalidOutcome();
		return { ok: true, equation: { kind: 'vertical', x: parsed.value } };
	}

	// Standard form: both sides are linear expressions; bring all terms
	// to the left so the result is ax + by = c.
	const left = parseLinearSide(lhs);
	const right = parseLinearSide(rhs);
	if (left === null || right === null) return invalidOutcome();
	const a = left.x.sub(right.x);
	const b = left.y.sub(right.y);
	const c = right.c.sub(left.c);
	if (a.isZero() && b.isZero()) {
		return {
			ok: true,
			equation: c.isZero()
				? { kind: 'degenerate-all' }
				: { kind: 'degenerate-none' },
		};
	}
	return { ok: true, equation: { kind: 'standard', a, b, c } };
}

/**
 * Convert a parsed equation to its line forms, or null when it does not
 * determine a unique straight line (the degenerate cases).
 */
export function parsedEquationToLine(eq: ParsedEquation): LineEquation | null {
	switch (eq.kind) {
		case 'degenerate-all':
		case 'degenerate-none':
			return null;
		case 'slope-intercept':
			return lineFromSlopeIntercept(eq.slope, eq.intercept);
		case 'horizontal':
			return lineFromSlopeIntercept(new Fraction(0), eq.y);
		case 'vertical':
			return buildLine({
				slope: null,
				yIntercept: null,
				anchor: null,
				verticalX: eq.x,
			});
		case 'standard': {
			if (eq.a.isZero() && eq.b.isZero()) return null;
			if (eq.b.isZero()) {
				return buildLine({
					slope: null,
					yIntercept: null,
					anchor: null,
					verticalX: eq.c.div(eq.a),
				});
			}
			const m = eq.a.neg().div(eq.b);
			const yIntercept = eq.c.div(eq.b);
			return lineFromSlopeIntercept(m, yIntercept);
		}
	}
}

// ---------- Parallel / perpendicular slopes ----------

/**
 * Slope of a line parallel to the given one: the slope is unchanged, and
 * a vertical line stays vertical (slope null, isVertical true).
 * `m` is null exactly when the line is vertical.
 */
export function parallelSlope(
	m: Fraction | null,
	isVertical: boolean,
): { slope: Fraction | null; isVertical: boolean } {
	if (isVertical) return { slope: null, isVertical: true };
	return { slope: m, isVertical: false };
}

/**
 * Slope of a line perpendicular to the given one:
 * - perpendicular to a vertical line is horizontal (slope 0);
 * - perpendicular to a horizontal line (m = 0) is vertical;
 * - otherwise the slope is −1/m.
 * `m` is null exactly when the slope is undefined, i.e. the line is
 * vertical, so a null slope is treated the same as isVertical.
 */
export function perpendicularSlope(
	m: Fraction | null,
	isVertical: boolean,
): { slope: Fraction | null; isVertical: boolean } {
	if (isVertical || m === null) {
		return { slope: new Fraction(0), isVertical: false };
	}
	if (m.isZero()) {
		return { slope: null, isVertical: true };
	}
	return { slope: new Fraction(-1).div(m), isVertical: false };
}
