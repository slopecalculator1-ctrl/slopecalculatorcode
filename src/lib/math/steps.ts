/**
 * steps.ts — worked steps for the slope between two points.
 *
 * Every step is generated from the actual points: the substitution shows
 * the real coordinates, and the rise, run and final slope are the real
 * computed values. The Unicode minus sign − (U+2212) and Unicode
 * subscripts (x₁, y₁, x₂, y₂) are used in the rendered strings.
 *
 * Special cases:
 * - Vertical line (run = 0): the steps show the division by zero and
 *   explain that the slope is undefined.
 * - Identical points: the steps explain that the points do not determine
 *   a unique line, so there is no slope to calculate.
 * - Horizontal line (rise = 0): the steps show rise 0 and end in slope 0.
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STEP_STRINGS below (templates with {placeholders} filled from the
 * points and the computed slope). slopeSteps() takes `templates =
 * EN_STEP_STRINGS` as an optional last parameter; callers that pass
 * nothing get byte-identical English output. The homepage calculator
 * spreads EN_STEP_STRINGS into its own EN_STRINGS.templates and passes
 * its (translated) templates through — see
 * src/lib/calculators/slopeCalculator.ts. Placeholders: {pointA},
 * {pointB} are "(x, y)" points; {x1} {y1} {x2} {y2} {rise} {run}
 * {slope} are formatted values; {decimal} is a 3-place approximation;
 * {gcd} is the greatest common divisor. Never rename a placeholder.
 */
import { Fraction } from './fraction.js';
import { slopeFromPoints } from './slope.js';
import type { Point, Step } from './types.js';

/** Unicode minus sign (U+2212). */
const MINUS = '−';

/** Fraction.toString() with the ASCII hyphen replaced by the Unicode minus. */
function display(f: Fraction): string {
	return f.toString().replace('-', MINUS);
}

function formatPoint(p: Point): string {
	return `(${display(p.x)}, ${display(p.y)})`;
}

function gcdInt(a: number, b: number): number {
	let x = Math.abs(a);
	let y = Math.abs(b);
	while (y !== 0) {
		const t = x % y;
		x = y;
		y = t;
	}
	return x;
}

/** Decimal approximation rounded to 3 places, e.g. 1/3 -> "0.333". */
function decimalApprox(f: Fraction): string {
	const rounded = Math.round(f.toNumber() * 1000) / 1000;
	const text = Object.is(rounded, -0) ? '0' : String(rounded);
	return text.replace('-', MINUS);
}

/**
 * All user-facing strings this module produces, in English.
 * `slopeSteps()` fills the {placeholders} from the points and the
 * computed slope. This object is spread into the homepage
 * calculator's EN_STRINGS.templates (see slopeCalculator.ts) so the
 * dump script carries the step templates into the page JSON; it is
 * also the default for every other caller of slopeSteps().
 */
export const EN_STEP_STRINGS: Record<string, string> = {
	step1Title: 'Step 1: Identify the two points',
	step1Detail:
		'The two points are A {pointA} and B {pointB}. Point A gives x₁ = {x1} and y₁ = {y1}; point B gives x₂ = {x2} and y₂ = {y2}.',
	step1Result: 'A {pointA}, B {pointB}',
	stepIdenticalTitle: 'Step 2: Check whether the points determine a line',
	stepIdenticalDetail:
		'Both points are {pointA}, so x₂ − x₁ = 0 and y₂ − y₁ = 0. Two identical points do not determine a unique line — infinitely many lines pass through a single point, so there is no single slope to calculate.',
	stepIdenticalResult: 'No unique line',
	step2Title: 'Step 2: Write the slope formula',
	step2Formula: 'm = (y₂ − y₁) / (x₂ − x₁)',
	step2Detail:
		'The slope m is the change in y (the rise) divided by the change in x (the run).',
	step2Result: 'm = (y₂ − y₁) / (x₂ − x₁)',
	step3Title: 'Step 3: Substitute the coordinates',
	step3Substitution: 'm = ({y2} − {y1}) / ({x2} − {x1})',
	step3Detail:
		'Replace y₂ with {y2}, y₁ with {y1}, x₂ with {x2} and x₁ with {x1}.',
	step3Result: 'm = ({y2} − {y1}) / ({x2} − {x1})',
	step4Title: 'Step 4: Calculate the rise and the run',
	step4Detail:
		'Rise = y₂ − y₁ = {y2} − {y1} = {rise}. Run = x₂ − x₁ = {x2} − {x1} = {run}.',
	step4Result: 'Rise = {rise}, Run = {run}',
	step5UndefinedTitle: 'Step 5: Divide the rise by the run',
	step5UndefinedDetail:
		'The run is 0, so the slope would be m = {rise} / 0. Division by zero is undefined, so this slope cannot be calculated as a number.',
	step5UndefinedResult: 'm = undefined',
	step6UndefinedTitle: 'Step 6: State the result',
	step6UndefinedDetail:
		'The line through the two points is vertical, and a vertical line has an undefined slope.',
	step6UndefinedResult: 'Slope is undefined',
	step5Title: 'Step 5: Simplify the fraction',
	step5ZeroDetail:
		'The rise is 0, so m = 0 / {run} = 0. A zero numerator always gives a slope of 0.',
	step5ZeroResult: 'm = 0',
	step5GcdDetail:
		'Divide the numerator and the denominator by their greatest common divisor, {gcd}: {rise} / {run} = {slope}.',
	step5GcdResult: 'm = {slope}',
	step5SimpleDetail:
		'The fraction {rise} / {run} is already in its simplest form.',
	step5SimpleResult: 'm = {slope}',
	step5ExactDetail:
		'The slope is already in its simplest form as the exact fraction {slope}.',
	step5ExactResult: 'm = {slope}',
	step6Title: 'Step 6: State the result',
	step6Detail:
		'The slope of the line through {pointA} and {pointB} is {slope}.',
	step6Result: 'm = {slope}',
	step6ApproxDetail:
		'The slope of the line through {pointA} and {pointB} is {slope}, which is approximately {decimal} as a decimal.',
	step6ApproxResult: 'm = {slope} ≈ {decimal}',
};

/** Fill {placeholders} in a template from values keyed by name. */
function fillTemplate(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

/** Look a step template up (falling back to EN_STEP_STRINGS when the
 *  passed object is missing the key) and fill its placeholders. */
function tpl(
	templates: Record<string, string>,
	key: string,
	vars: Record<string, string>,
): string {
	const raw = templates[key] ?? EN_STEP_STRINGS[key] ?? key;
	return fillTemplate(raw, vars);
}

export function slopeSteps(
	a: Point,
	b: Point,
	templates: Record<string, string> = EN_STEP_STRINGS,
): Step[] {
	const result = slopeFromPoints(a, b);
	const rise = result.rise;
	const run = result.run;
	const v: Record<string, string> = {
		pointA: formatPoint(a),
		pointB: formatPoint(b),
		x1: display(a.x),
		y1: display(a.y),
		x2: display(b.x),
		y2: display(b.y),
		rise: display(rise),
		run: display(run),
	};

	const step1: Step = {
		title: tpl(templates, 'step1Title', v),
		detail: tpl(templates, 'step1Detail', v),
		result: tpl(templates, 'step1Result', v),
	};

	if (result.kind === 'identical') {
		return [
			step1,
			{
				title: tpl(templates, 'stepIdenticalTitle', v),
				detail: tpl(templates, 'stepIdenticalDetail', v),
				result: tpl(templates, 'stepIdenticalResult', v),
			},
		];
	}

	const steps: Step[] = [
		step1,
		{
			title: tpl(templates, 'step2Title', v),
			formula: tpl(templates, 'step2Formula', v),
			detail: tpl(templates, 'step2Detail', v),
			result: tpl(templates, 'step2Result', v),
		},
		{
			title: tpl(templates, 'step3Title', v),
			substitution: tpl(templates, 'step3Substitution', v),
			detail: tpl(templates, 'step3Detail', v),
			result: tpl(templates, 'step3Result', v),
		},
		{
			title: tpl(templates, 'step4Title', v),
			detail: tpl(templates, 'step4Detail', v),
			result: tpl(templates, 'step4Result', v),
		},
	];

	if (result.kind === 'undefined') {
		steps.push(
			{
				title: tpl(templates, 'step5UndefinedTitle', v),
				detail: tpl(templates, 'step5UndefinedDetail', v),
				result: tpl(templates, 'step5UndefinedResult', v),
			},
			{
				title: tpl(templates, 'step6UndefinedTitle', v),
				detail: tpl(templates, 'step6UndefinedDetail', v),
				result: tpl(templates, 'step6UndefinedResult', v),
			},
		);
		return steps;
	}

	const slope = result.slope as Fraction;
	const sv: Record<string, string> = {
		...v,
		slope: display(slope),
		decimal: decimalApprox(slope),
	};

	// Step 5: simplify the fraction.
	if (rise.isZero()) {
		steps.push({
			title: tpl(templates, 'step5Title', sv),
			detail: tpl(templates, 'step5ZeroDetail', sv),
			result: tpl(templates, 'step5ZeroResult', sv),
		});
	} else if (rise.isInteger() && run.isInteger()) {
		const g = gcdInt(rise.toNumber(), run.toNumber());
		if (g > 1) {
			steps.push({
				title: tpl(templates, 'step5Title', sv),
				detail: tpl(templates, 'step5GcdDetail', { ...sv, gcd: String(g) }),
				result: tpl(templates, 'step5GcdResult', sv),
			});
		} else {
			steps.push({
				title: tpl(templates, 'step5Title', sv),
				detail: tpl(templates, 'step5SimpleDetail', sv),
				result: tpl(templates, 'step5SimpleResult', sv),
			});
		}
	} else {
		steps.push({
			title: tpl(templates, 'step5Title', sv),
			detail: tpl(templates, 'step5ExactDetail', sv),
			result: tpl(templates, 'step5ExactResult', sv),
		});
	}

	// Step 6: state the final result (fraction, and decimal when useful).
	if (slope.isInteger()) {
		steps.push({
			title: tpl(templates, 'step6Title', sv),
			detail: tpl(templates, 'step6Detail', sv),
			result: tpl(templates, 'step6Result', sv),
		});
	} else {
		steps.push({
			title: tpl(templates, 'step6Title', sv),
			detail: tpl(templates, 'step6ApproxDetail', sv),
			result: tpl(templates, 'step6ApproxResult', sv),
		});
	}
	return steps;
}
