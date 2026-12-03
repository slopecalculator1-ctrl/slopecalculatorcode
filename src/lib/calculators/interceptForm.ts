/**
 * interceptForm.ts — slope-intercept form calculator wiring (single shared
 * state). Modes: slope+intercept, slope+point, two points, convert an
 * equation, find the y-intercept. The math engine (src/lib/math) is the
 * only place calculations happen; results, graph, steps and copied text
 * are all rendered from the same validated calculation.
 *
 * Step builders are pure functions (exported for unit tests).
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STRINGS below ({ui} = static labels, {templates} = strings with
 * {placeholders} filled from structured data). The step builders and
 * initInterceptFormCalculator() take `strings = EN_STRINGS` as an
 * optional last parameter; callers that pass nothing get byte-identical
 * English output. Parse errors from src/lib/math (invalid input text)
 * and the slopeSteps() steps from src/lib/math pass through
 * untranslated: they are shared across calculators and localising
 * them is a later cross-calculator job.
 */
import {
	Fraction,
	parseEquation,
	parseNumber,
	lineFromPoints,
	lineFromSlopePoint,
	lineFromSlopeIntercept,
	parsedEquationToLine,
	slopeSteps,
	formatDecimal,
	type LineEquation,
	type ParsedEquation,
	type Point,
	type Step,
} from '../math/index.js';
import {
	createEquationGraph,
	type EquationGraphLabels,
	type GraphState,
} from '../graphing/equationGraph.js';
import type { CalculatorStrings } from '../../i18n/content.js';
import {
	resolveMathError,
	type SharedErrors,
} from '../../i18n/errorMessages.js';

/** Strings type for this calculator: the shared CalculatorStrings shape. */
export type InterceptStrings = CalculatorStrings;

/**
 * All user-facing strings this calculator produces, in English.
 * `ui` = static labels (no placeholders). `templates` = strings with
 * {placeholders}, filled from structured data at render time.
 * Placeholder names must never be renamed by translators — the code
 * fills them by name. This object is pasted verbatim into
 * src/i18n/pages/slope-intercept-form-calculator/en.json (`calculator`
 * key) via `node --experimental-strip-types
 * scripts/dump-calc-strings.mjs interceptForm`; never hand-copy it.
 */
export const EN_STRINGS: InterceptStrings = {
	ui: {
		calculatorHeading: 'Slope intercept form calculator',
		modeLabel: 'Calculator mode',
		modeSlopeIntercept: 'Slope & Intercept',
		modeSlopePoint: 'Slope & Point',
		modeTwoPoints: 'Two Points',
		modeConvert: 'Convert Equation',
		modeYIntercept: 'Find Y-Intercept',
		slopeLabel: 'Slope (m)',
		yInterceptLabel: 'Y-intercept (b)',
		slopeSliderLabel: 'Adjust slope (m)',
		yInterceptSliderLabel: 'Adjust y-intercept (b)',
		inputHint: 'Enter a number, decimal, or fraction.',
		slopePointHint: 'Enter the slope and one point on the line.',
		twoPointsHint: 'Enter the coordinates of two points on the line.',
		pointALabel: 'Point A',
		pointBLabel: 'Point B',
		convertLabel: 'Linear equation',
		convertHint: 'Enter an equation such as y = 2x + 1, 2x + 4y = 12, or x = 4.',
		yintHint: 'Enter an equation such as y = 2x + 1 or 2x + 4y = 12 to find its y-intercept.',
		calculateButton: 'Calculate',
		resetButton: 'Reset',
		tryExampleButton: 'Try an Example',
		resultsHeading: 'Result',
		resultEmptyInitial: 'Enter a slope and a y-intercept to calculate the slope-intercept form.',
		resultLabel: 'Slope-intercept form',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		zoomInButton: 'Zoom in',
		zoomOutButton: 'Zoom out',
		graphResetButton: 'Reset graph',
		detailsSummary: 'Detailed results',
		detailSlope: 'Slope (m)',
		detailYIntercept: 'Y-intercept (b)',
		detailXIntercept: 'X-intercept',
		detailStandard: 'Standard form',
		detailPointSlope: 'Point-slope form',
		detailClassification: 'Classification',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you calculate the slope-intercept form.',
		graphTitle: 'Line graph',
		graphDescription: 'Interactive graph showing the line. Drag a point to change it, or use the arrow keys when a point is focused.',
		graphAriaLabel: 'Interactive coordinate graph',
		graphEmptyText: 'Enter values to draw the line.',
	},
	templates: {
		errorDistinctPoints: 'Enter two distinct points to determine a unique line.',
		errorDegenerateAll: 'This equation is satisfied by every point, so it does not determine a unique straight line.',
		errorDegenerateNone: 'This equation has no solution, so it does not represent a straight line.',
		errorNoUniqueLine: 'This equation does not represent a unique straight line.',
		errorEmpty: 'Check the inputs above — the slope-intercept form cannot be calculated yet.',
		graphDescEmpty: 'No graph is shown yet. Enter valid values to draw the line.',
		graphDescLine: 'Graph of the line {equation}. It crosses the y-axis at (0, {yInt}) and the x-axis at ({xInt}, 0).',
		graphDescLineNoXInt: 'Graph of the line {equation}. It crosses the y-axis at (0, {yInt}).',
		graphDescVertical: 'Graph of the vertical line {equation}. It cannot be written as y = mx + b.',
		noteNoYIntercept: 'A vertical line never crosses the y-axis, so it has no y-intercept.',
		noteVertical: 'A vertical line cannot be written in slope-intercept form, because its slope is undefined.',
		noteHorizontal: 'Horizontal line — the slope is 0.',
		noteNegative: 'Negative slope — the line falls from left to right.',
		notePositive: 'Positive slope — the line rises from left to right.',
		classificationVertical: 'Vertical line',
		classificationZero: 'Zero slope',
		classificationNegative: 'Negative slope',
		classificationPositive: 'Positive slope',
		primaryNoYIntercept: 'No y-intercept',
		statusNoYIntercept: 'No y-intercept: the line is vertical.',
		statusVertical: 'Vertical line {equation}. It has no slope-intercept form.',
		statusResult: 'Slope-intercept form is {equation}.',
		statusReset: 'Calculator reset. Enter values to calculate the slope-intercept form.',
		copyTitle: 'Slope Intercept Form Calculator — CalculatorSlope',
		copySlopeIntercept: 'Slope-intercept form: {equation}',
		copyLineNoForm: 'Line: {equation} (no slope-intercept form)',
		copySlope: 'Slope: {slope}',
		copySlopeUndefined: 'Slope: undefined',
		copyYIntercept: 'Y-intercept: {value}',
		copyYInterceptEmpty: 'Y-intercept: —',
		copyXIntercept: 'X-intercept: {value}',
		copyXInterceptEmpty: 'X-intercept: —',
		copyStandard: 'Standard form: {equation}',
		copyPointSlope: 'Point-slope form: {form}',
		copyPointSlopeEmpty: 'Point-slope form: —',
		copySuccess: 'Copied to clipboard.',
		copyFailed: 'Copy failed — select the results manually.',
		detailSlopeUndefined: 'Undefined',
		detailSlopeApprox: '{slope} (≈ {decimal})',
		detailXInterceptEvery: 'Every point on the line',
		graphRunLabel: 'Run: {run}',
		graphRiseLabel: 'Rise: {rise}',
		graphSlopeLabel: 'm = {slope}',
		graphUndefinedSlope: 'Undefined slope',
		graphYIntPrefix: 'y-int',
		graphXIntPrefix: 'x-int',
		graphPointAriaDraggable: 'Point {name} at ({x}, {y}). Use arrow keys to move it.',
		graphPointAriaStatic: 'Point {name} at ({x}, {y})',
		stepTitleFindXInt: 'Step {n}: Find the x-intercept',
		stepXInterceptInfiniteDetail: 'The line is y = 0, the x-axis itself, so every point on the line is an x-intercept. There is no single x-intercept value.',
		stepXInterceptInfiniteResult: 'Infinitely many x-intercepts',
		stepXInterceptNoneDetail: 'The line is horizontal and never crosses the x-axis, so it has no x-intercept.',
		stepXInterceptNoneResult: 'No x-intercept',
		stepXInterceptFormula: 'x = −b / m',
		stepXInterceptSubstitution: 'x = {negB} / {m} = {xInt}',
		stepXInterceptDetail: 'The x-intercept is where y = 0. Set y = 0 in y = mx + b and solve for x.',
		stepXInterceptResult: 'x-intercept = {xInt}',
		stepTitleStateResult: 'Step {n}: State the result',
		stepStateResultDetail: 'The slope-intercept form is {equation}. The slope is {m}, so the line {classification}.',
		stepClassificationHorizontal: 'horizontal',
		stepClassificationFalls: 'falls from left to right',
		stepClassificationRises: 'rises from left to right',
		stepTitleIdentifySI: 'Step 1: Identify the slope and the y-intercept',
		stepIdentifySIDetail: 'The slope is m = {m} and the y-intercept is b = {b}. The line crosses the y-axis at (0, {b}).',
		stepIdentifySIResult: 'm = {m}, b = {b}',
		stepTitleWriteForm: 'Step {n}: Write the slope-intercept form',
		stepWriteFormFormula: 'y = mx + b',
		stepWriteFormDetail: 'In y = mx + b, m is the slope and b is the y-intercept.',
		stepWriteFormResult: 'y = mx + b',
		stepTitleSubstitute: 'Step 3: Substitute m and b',
		stepSubstituteDetail: 'Replace m with {m} and b with {b}.',
		stepTitleIdentifySP: 'Step 1: Identify the slope and the point',
		stepIdentifySPDetail: 'The slope is m = {m} and the line passes through {point}, so x₁ = {x1} and y₁ = {y1}.',
		stepIdentifySPResult: 'm = {m}, point {point}',
		stepTitleFindB: 'Step {n}: Find the y-intercept',
		stepFindBFormula: 'b = y₁ − mx₁',
		stepFindBSubstitution: 'b = {y1} − {m} × {x1} = {y1} − {mx1} = {b}',
		stepFindBDetail: 'The y-intercept b is the value of y when x = 0. Substitute the known point into y = mx + b and solve for b.',
		stepFindBResult: 'b = {b}',
		stepTwoPointsFindBDetail: 'Substitute the first point into y = mx + b and solve for b.',
		stepIdenticalDetail: 'Two identical points do not determine a unique line, so there is no slope-intercept form to write.',
		stepIdenticalResult: 'No unique line',
		stepVerticalDetail: 'A vertical line cannot be written as y = mx + b, because its slope is undefined. The line is {standard}.',
		stepVerticalResult: 'No slope-intercept form',
		stepTitleCheck: 'Step 1: Check the equation',
		stepCheckDetail: 'This equation does not represent a unique straight line, so there is no slope-intercept form to find.',
		stepCheckResult: 'No unique line',
		stepTitleIdentifyLine: 'Step 1: Identify the line',
		stepIdentifyLineDetail: 'The equation describes the vertical line {standard}. A vertical line has an undefined slope.',
		stepIdentifyLineDetailYInt: 'The equation describes the vertical line {standard}.',
		stepWriteFormVerticalDetail: 'A vertical line cannot be written as y = mx + b, because that form requires a defined slope. The line is {standard}.',
		stepWriteFormVerticalResult: 'No slope-intercept form',
		stepTitleRead: 'Step 1: Read the slope and the y-intercept',
		stepReadDetail: 'The equation is already in slope-intercept form, so the slope is m = {m} and the y-intercept is b = {b}.',
		stepReadDetailPlain: 'The slope is m = {m} and the y-intercept is b = {b}.',
		stepTitleIdentifyABC: 'Step 1: Identify A, B, and C',
		stepIdentifyABCDetail: 'In the standard form Ax + By = C, A = {a}, B = {b} and C = {c}.',
		stepIdentifyABCResult: 'A = {a}, B = {b}, C = {c}',
		stepTitleFindSlopeB: 'Step 2: Find the slope and the y-intercept',
		stepFindSlopeBFormula: 'm = −A / B,  b = C / B  (B ≠ 0)',
		stepFindSlopeBSubstitution: 'm = −({a}) / {b} = {m}; b = {c} / {b} = {bVal}',
		stepFindSlopeBDetail: 'Solve Ax + By = C for y: By = −Ax + C, then divide by B.',
		stepFindSlopeBResult: 'm = {m}, b = {bVal}',
		stepCheckYIntDetail: 'This equation does not represent a unique straight line, so there is no y-intercept to find.',
		stepFindYIntVerticalDetail: 'A vertical line never crosses the y-axis, so it has no y-intercept. Its x-intercept is {xInt}.',
		stepFindYIntVerticalResult: 'No y-intercept',
		stepTitleIdentifyBC: 'Step 1: Identify B and C',
		stepIdentifyBCDetail: 'In the standard form Ax + By = C, B = {b} and C = {c}.',
		stepIdentifyBCResult: 'B = {b}, C = {c}',
		stepTitleSolveYInt: 'Step 2: Solve for the y-intercept',
		stepSolveYIntFormula: 'b = C / B  (B ≠ 0)',
		stepSolveYIntSubstitution: 'b = {c} / {b} = {bVal}',
		stepSolveYIntDetail: 'The y-intercept is the value of y when x = 0. Setting x = 0 in Ax + By = C gives By = C, so b = C / B.',
		stepSolveYIntResult: 'b = {bVal}',
		stepStateYIntDetail: 'The line crosses the y-axis at (0, {b}).',
		stepStateYIntResult: 'y-intercept = {b}',
		stepTitleReadYInt: 'Step 1: Read the y-intercept',
		stepReadYIntDetail: 'The equation is in slope-intercept form, so the y-intercept is the constant term: b = {b}.',
		stepReadYIntResult: 'b = {b}',
	},
};

/** Fill {placeholders} in a template from values keyed by name. */
export function fillTemplate(
	template: string,
	vars: Record<string, string>,
): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

/** Look a template up in `strings` (falling back to EN_STRINGS when a
 *  translated object is missing the key) and fill its placeholders. */
function tpl(
	strings: InterceptStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const raw = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(raw, vars);
}

/** Look a static UI label up in `strings` (EN fallback as above). */
function ui(strings: InterceptStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

type Mode =
	| 'slope-intercept'
	| 'slope-point'
	| 'two-points'
	| 'convert'
	| 'y-intercept';

/** Unicode minus sign (U+2212). */
const MINUS = '−';

/** Fraction.toString() with the ASCII hyphen replaced by the Unicode minus. */
function display(f: Fraction): string {
	return f.toString().replace('-', MINUS);
}

function fmtPoint(p: Point): string {
	return `(${display(p.x)}, ${display(p.y)})`;
}

/** "3x", "x", "−x", "−0.5x" — the slope term of an equation, using the
 * engine's convention: a terminating decimal when one exists, otherwise
 * the exact fraction. */
function displayCoefficient(f: Fraction): string {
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
	if (den !== 1n) return display(f);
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

function mxTerm(m: Fraction): string {
	if (m.equals(new Fraction(1))) return 'x';
	if (m.equals(new Fraction(-1))) return `${MINUS}x`;
	return `${displayCoefficient(m)}x`;
}

// ---------- Step builders ----------

function xInterceptStep(
	m: Fraction,
	b: Fraction,
	n: number,
	strings: InterceptStrings = EN_STRINGS,
): Step {
	const nStr = String(n);
	if (m.isZero()) {
		if (b.isZero()) {
			return {
				title: tpl(strings, 'stepTitleFindXInt', { n: nStr }),
				detail: tpl(strings, 'stepXInterceptInfiniteDetail'),
				result: tpl(strings, 'stepXInterceptInfiniteResult'),
			};
		}
		return {
			title: tpl(strings, 'stepTitleFindXInt', { n: nStr }),
			detail: tpl(strings, 'stepXInterceptNoneDetail'),
			result: tpl(strings, 'stepXInterceptNoneResult'),
		};
	}
	const xInt = b.neg().div(m);
	return {
		title: tpl(strings, 'stepTitleFindXInt', { n: nStr }),
		formula: tpl(strings, 'stepXInterceptFormula'),
		substitution: tpl(strings, 'stepXInterceptSubstitution', {
			negB: display(b.neg()),
			m: display(m),
			xInt: display(xInt),
		}),
		detail: tpl(strings, 'stepXInterceptDetail'),
		result: tpl(strings, 'stepXInterceptResult', { xInt: display(xInt) }),
	};
}

function stateResultStep(
	m: Fraction,
	b: Fraction,
	n: number,
	strings: InterceptStrings = EN_STRINGS,
): Step {
	const equation = lineFromSlopeIntercept(m, b).slopeIntercept as string;
	const classification = m.isZero()
		? tpl(strings, 'stepClassificationHorizontal')
		: m.isNegative()
			? tpl(strings, 'stepClassificationFalls')
			: tpl(strings, 'stepClassificationRises');
	return {
		title: tpl(strings, 'stepTitleStateResult', { n: String(n) }),
		detail: tpl(strings, 'stepStateResultDetail', {
			equation,
			m: display(m),
			classification,
		}),
		result: equation,
	};
}

export function interceptStepsFromSlopeIntercept(
	m: Fraction,
	b: Fraction,
	strings: InterceptStrings = EN_STRINGS,
): Step[] {
	return [
		{
			title: tpl(strings, 'stepTitleIdentifySI'),
			detail: tpl(strings, 'stepIdentifySIDetail', {
				m: display(m),
				b: display(b),
			}),
			result: tpl(strings, 'stepIdentifySIResult', {
				m: display(m),
				b: display(b),
			}),
		},
		{
			title: tpl(strings, 'stepTitleWriteForm', { n: '2' }),
			formula: tpl(strings, 'stepWriteFormFormula'),
			detail: tpl(strings, 'stepWriteFormDetail'),
			result: tpl(strings, 'stepWriteFormResult'),
		},
		{
			title: tpl(strings, 'stepTitleSubstitute'),
			substitution: `y = ${mxTerm(m)}${b.isZero() ? '' : b.isNegative() ? ` ${MINUS} ${display(b.abs())}` : ` + ${display(b)}`}`,
			detail: tpl(strings, 'stepSubstituteDetail', {
				m: display(m),
				b: display(b),
			}),
			result: lineFromSlopeIntercept(m, b).slopeIntercept as string,
		},
		xInterceptStep(m, b, 4, strings),
		stateResultStep(m, b, 5, strings),
	];
}

export function interceptStepsFromSlopePoint(
	m: Fraction,
	p: Point,
	strings: InterceptStrings = EN_STRINGS,
): Step[] {
	const b = p.y.sub(m.mul(p.x));
	return [
		{
			title: tpl(strings, 'stepTitleIdentifySP'),
			detail: tpl(strings, 'stepIdentifySPDetail', {
				m: display(m),
				point: fmtPoint(p),
				x1: display(p.x),
				y1: display(p.y),
			}),
			result: tpl(strings, 'stepIdentifySPResult', {
				m: display(m),
				point: fmtPoint(p),
			}),
		},
		{
			title: tpl(strings, 'stepTitleFindB', { n: '2' }),
			formula: tpl(strings, 'stepFindBFormula'),
			substitution: tpl(strings, 'stepFindBSubstitution', {
				y1: display(p.y),
				m: display(m),
				x1: display(p.x),
				mx1: display(m.mul(p.x)),
				b: display(b),
			}),
			detail: tpl(strings, 'stepFindBDetail'),
			result: tpl(strings, 'stepFindBResult', { b: display(b) }),
		},
		{
			title: tpl(strings, 'stepTitleWriteForm', { n: '3' }),
			formula: tpl(strings, 'stepWriteFormFormula'),
			substitution: `y = ${mxTerm(m)}${b.isZero() ? '' : b.isNegative() ? ` ${MINUS} ${display(b.abs())}` : ` + ${display(b)}`}`,
			detail: tpl(strings, 'stepSubstituteDetail', {
				m: display(m),
				b: display(b),
			}),
			result: lineFromSlopeIntercept(m, b).slopeIntercept as string,
		},
		xInterceptStep(m, b, 4, strings),
		stateResultStep(m, b, 5, strings),
	];
}

export function interceptStepsFromTwoPoints(
	a: Point,
	b: Point,
	strings: InterceptStrings = EN_STRINGS,
): Step[] {
	const steps = slopeSteps(a, b);
	const n = steps.length + 1;
	const line = lineFromPoints(a, b);
	if (line === null) {
		steps.push({
			title: tpl(strings, 'stepTitleWriteForm', { n: String(n) }),
			detail: tpl(strings, 'stepIdenticalDetail'),
			result: tpl(strings, 'stepIdenticalResult'),
		});
		return steps;
	}
	if (line.slope === null) {
		steps.push({
			title: tpl(strings, 'stepTitleWriteForm', { n: String(n) }),
			detail: tpl(strings, 'stepVerticalDetail', {
				standard: line.standard,
			}),
			result: tpl(strings, 'stepVerticalResult'),
		});
		return steps;
	}
	const m = line.slope;
	const yIntercept = line.yIntercept as Fraction;
	steps.push(
		{
			title: tpl(strings, 'stepTitleFindB', { n: String(n) }),
			formula: tpl(strings, 'stepFindBFormula'),
			substitution: tpl(strings, 'stepFindBSubstitution', {
				y1: display(a.y),
				m: display(m),
				x1: display(a.x),
				mx1: display(m.mul(a.x)),
				b: display(yIntercept),
			}),
			detail: tpl(strings, 'stepTwoPointsFindBDetail'),
			result: tpl(strings, 'stepFindBResult', { b: display(yIntercept) }),
		},
		{
			title: tpl(strings, 'stepTitleWriteForm', { n: String(n + 1) }),
			formula: tpl(strings, 'stepWriteFormFormula'),
			detail: tpl(strings, 'stepSubstituteDetail', {
				m: display(m),
				b: display(yIntercept),
			}),
			result: line.slopeIntercept as string,
		},
		xInterceptStep(m, yIntercept, n + 2, strings),
		stateResultStep(m, yIntercept, n + 3, strings),
	);
	return steps;
}

export function interceptStepsFromParsed(
	eq: ParsedEquation,
	line: LineEquation | null,
	strings: InterceptStrings = EN_STRINGS,
): Step[] {
	if (line === null) {
		return [
			{
				title: tpl(strings, 'stepTitleCheck'),
				detail: tpl(strings, 'stepCheckDetail'),
				result: tpl(strings, 'stepCheckResult'),
			},
		];
	}
	if (line.slope === null) {
		return [
			{
				title: tpl(strings, 'stepTitleIdentifyLine'),
				detail: tpl(strings, 'stepIdentifyLineDetail', {
					standard: line.standard,
				}),
				result: line.standard,
			},
			{
				title: tpl(strings, 'stepTitleWriteForm', { n: '2' }),
				detail: tpl(strings, 'stepWriteFormVerticalDetail', {
					standard: line.standard,
				}),
				result: tpl(strings, 'stepWriteFormVerticalResult'),
			},
		];
	}
	const m = line.slope;
	const b = line.yIntercept as Fraction;
	if (eq.kind === 'slope-intercept' || eq.kind === 'horizontal') {
		return [
			{
				title: tpl(strings, 'stepTitleRead'),
				detail: tpl(strings, 'stepReadDetail', {
					m: display(m),
					b: display(b),
				}),
				result: tpl(strings, 'stepIdentifySIResult', {
					m: display(m),
					b: display(b),
				}),
			},
			xInterceptStep(m, b, 2, strings),
			stateResultStep(m, b, 3, strings),
		];
	}
	if (eq.kind === 'standard') {
		return [
			{
				title: tpl(strings, 'stepTitleIdentifyABC'),
				detail: tpl(strings, 'stepIdentifyABCDetail', {
					a: display(eq.a),
					b: display(eq.b),
					c: display(eq.c),
				}),
				result: tpl(strings, 'stepIdentifyABCResult', {
					a: display(eq.a),
					b: display(eq.b),
					c: display(eq.c),
				}),
			},
			{
				title: tpl(strings, 'stepTitleFindSlopeB'),
				formula: tpl(strings, 'stepFindSlopeBFormula'),
				substitution: tpl(strings, 'stepFindSlopeBSubstitution', {
					a: display(eq.a),
					b: display(eq.b),
					c: display(eq.c),
					m: display(m),
					bVal: display(b),
				}),
				detail: tpl(strings, 'stepFindSlopeBDetail'),
				result: tpl(strings, 'stepFindSlopeBResult', {
					m: display(m),
					bVal: display(b),
				}),
			},
			{
				title: tpl(strings, 'stepTitleWriteForm', { n: '3' }),
				formula: tpl(strings, 'stepWriteFormFormula'),
				detail: tpl(strings, 'stepSubstituteDetail', {
					m: display(m),
					b: display(b),
				}),
				result: line.slopeIntercept as string,
			},
			xInterceptStep(m, b, 4, strings),
			stateResultStep(m, b, 5, strings),
		];
	}
	// Vertical kind is handled above; remaining kinds fall through here.
	return [
		{
			title: tpl(strings, 'stepTitleRead'),
			detail: tpl(strings, 'stepReadDetailPlain', {
				m: display(m),
				b: display(b),
			}),
			result: tpl(strings, 'stepIdentifySIResult', {
				m: display(m),
				b: display(b),
			}),
		},
		xInterceptStep(m, b, 2, strings),
		stateResultStep(m, b, 3, strings),
	];
}

export function yInterceptStepsFromParsed(
	eq: ParsedEquation,
	line: LineEquation | null,
	strings: InterceptStrings = EN_STRINGS,
): Step[] {
	if (line === null) {
		return [
			{
				title: tpl(strings, 'stepTitleCheck'),
				detail: tpl(strings, 'stepCheckYIntDetail'),
				result: tpl(strings, 'stepCheckResult'),
			},
		];
	}
	if (line.slope === null) {
		return [
			{
				title: tpl(strings, 'stepTitleIdentifyLine'),
				detail: tpl(strings, 'stepIdentifyLineDetailYInt', {
					standard: line.standard,
				}),
				result: line.standard,
			},
			{
				title: tpl(strings, 'stepTitleFindB', { n: '2' }),
				detail: tpl(strings, 'stepFindYIntVerticalDetail', {
					xInt: display(line.xIntercept as Fraction),
				}),
				result: tpl(strings, 'stepFindYIntVerticalResult'),
			},
		];
	}
	const b = line.yIntercept as Fraction;
	if (eq.kind === 'standard') {
		return [
			{
				title: tpl(strings, 'stepTitleIdentifyBC'),
				detail: tpl(strings, 'stepIdentifyBCDetail', {
					b: display(eq.b),
					c: display(eq.c),
				}),
				result: tpl(strings, 'stepIdentifyBCResult', {
					b: display(eq.b),
					c: display(eq.c),
				}),
			},
			{
				title: tpl(strings, 'stepTitleSolveYInt'),
				formula: tpl(strings, 'stepSolveYIntFormula'),
				substitution: tpl(strings, 'stepSolveYIntSubstitution', {
					c: display(eq.c),
					b: display(eq.b),
					bVal: display(b),
				}),
				detail: tpl(strings, 'stepSolveYIntDetail'),
				result: tpl(strings, 'stepSolveYIntResult', { bVal: display(b) }),
			},
			{
				title: tpl(strings, 'stepTitleStateResult', { n: '3' }),
				detail: tpl(strings, 'stepStateYIntDetail', { b: display(b) }),
				result: tpl(strings, 'stepStateYIntResult', { b: display(b) }),
			},
		];
	}
	return [
		{
			title: tpl(strings, 'stepTitleReadYInt'),
			detail: tpl(strings, 'stepReadYIntDetail', { b: display(b) }),
			result: tpl(strings, 'stepReadYIntResult', { b: display(b) }),
		},
		{
			title: tpl(strings, 'stepTitleStateResult', { n: '2' }),
			detail: tpl(strings, 'stepStateYIntDetail', { b: display(b) }),
			result: tpl(strings, 'stepStateYIntResult', { b: display(b) }),
		},
	];
}

// ---------- Wiring ----------

export function initInterceptFormCalculator(
	root: HTMLElement | null,
	strings: InterceptStrings = EN_STRINGS,
	/** Shared-errors catalogue for this locale. Defaults to {} — with
	 *  no catalogue every math error renders its own English message
	 *  (resolveMathError falls back to it). The component always
	 *  passes the locale catalogue (EN_ERRORS in English). */
	errors: SharedErrors = {},
): void {
	if (!root) return;
	const rootEl: HTMLElement = root;

	const $ = <T extends HTMLElement>(id: string): T =>
		root.querySelector(`#${id}`) as T;
	const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-mode-tab]')];
	const panels: Record<string, HTMLElement> = {};
	for (const el of root.querySelectorAll<HTMLElement>('[data-mode-panel]')) {
		panels[el.dataset.modePanel as string] = el;
	}

	const mEl = $<HTMLInputElement>('if-m');
	const bEl = $<HTMLInputElement>('if-b');
	const mSlider = $<HTMLInputElement>('if-m-slider');
	const bSlider = $<HTMLInputElement>('if-b-slider');
	const spMEl = $<HTMLInputElement>('if-sp-m');
	const spX1El = $<HTMLInputElement>('if-sp-x1');
	const spY1El = $<HTMLInputElement>('if-sp-y1');
	const x1El = $<HTMLInputElement>('if-x1');
	const y1El = $<HTMLInputElement>('if-y1');
	const x2El = $<HTMLInputElement>('if-x2');
	const y2El = $<HTMLInputElement>('if-y2');
	const convertEl = $<HTMLInputElement>('if-convert-eq');
	const yintEl = $<HTMLInputElement>('if-yint-eq');
	const calcBtn = $<HTMLButtonElement>('if-calculate-btn');
	const resetBtn = $<HTMLButtonElement>('if-reset-btn');
	const tryBtn = $<HTMLButtonElement>('if-try-example-btn');
	const errorEl = $('if-calc-error');
	const statusEl = $('if-result-status');
	const emptyEl = $('if-result-empty');
	const contentEl = $('if-result-content');
	const primaryEl = $('if-primary');
	const primaryNoteEl = $('if-primary-note');
	const copyBtn = $<HTMLButtonElement>('if-copy-btn');
	const copyFeedback = $('if-copy-feedback');
	const graphContainer = $('if-graph-container');
	const graphDesc = $('if-graph-desc');
	const stepsList = $('if-steps-list');
	const stepsEmpty = $('if-steps-empty');

	let mode: Mode = 'slope-intercept';
	let calculated = true;
	let lastGood: {
		line: LineEquation;
		points: [Point, Point];
		steps: Step[];
		vertical: boolean;
		noYIntercept: boolean;
	} | null = null;

	const graphLabels: EquationGraphLabels = {
		ariaLabel: ui(strings, 'graphAriaLabel'),
		title: ui(strings, 'graphTitle'),
		description: ui(strings, 'graphDescription'),
		runLabel: tpl(strings, 'graphRunLabel'),
		riseLabel: tpl(strings, 'graphRiseLabel'),
		slopeLabel: tpl(strings, 'graphSlopeLabel'),
		undefinedSlope: tpl(strings, 'graphUndefinedSlope'),
		yIntPrefix: tpl(strings, 'graphYIntPrefix'),
		xIntPrefix: tpl(strings, 'graphXIntPrefix'),
		pointAriaDraggable: tpl(strings, 'graphPointAriaDraggable'),
		pointAriaStatic: tpl(strings, 'graphPointAriaStatic'),
		emptyText: ui(strings, 'graphEmptyText'),
	};
	const graph = createEquationGraph(
		graphContainer,
		{
			onPointChange: () => {
				// Points are not draggable on this page; m/b change via inputs.
			},
			onPointPlace: () => {},
		},
		graphLabels,
	);

	function setMode(next: Mode, focusTab = false): void {
		if (lastGood) {
			const { line } = lastGood;
			if (next === 'slope-intercept' && line.slope !== null) {
				mEl.value = line.slope.toString();
				bEl.value = (line.yIntercept as Fraction).toString();
				syncSliders();
			} else if (next === 'slope-point' && line.slope !== null) {
				spMEl.value = line.slope.toString();
				const anchor = line.pointSlope
					? { x: new Fraction(0), y: line.yIntercept as Fraction }
					: { x: new Fraction(0), y: new Fraction(0) };
				spX1El.value = anchor.x.toString();
				spY1El.value = anchor.y.toString();
			} else if (next === 'two-points') {
				const [a, b] = lastGood.points;
				x1El.value = a.x.toString();
				y1El.value = a.y.toString();
				x2El.value = b.x.toString();
				y2El.value = b.y.toString();
			} else if (next === 'convert' || next === 'y-intercept') {
				const eq = line.slopeIntercept ?? line.standard;
				if (next === 'convert') convertEl.value = eq;
				else yintEl.value = eq;
			}
		}
		mode = next;
		for (const tab of tabs) {
			const active = tab.dataset.modeTab === next;
			tab.setAttribute('aria-selected', String(active));
			tab.tabIndex = active ? 0 : -1;
			if (active && focusTab) tab.focus();
		}
		for (const [key, panel] of Object.entries(panels)) {
			panel.hidden = key !== next;
		}
		if (calculated) recompute(false);
	}

	tabs.forEach((tab, i) => {
		tab.addEventListener('click', () => setMode(tab.dataset.modeTab as Mode));
		tab.addEventListener('keydown', (ev) => {
			let next: number | null = null;
			if (ev.key === 'ArrowRight') next = (i + 1) % tabs.length;
			else if (ev.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
			else if (ev.key === 'Home') next = 0;
			else if (ev.key === 'End') next = tabs.length - 1;
			if (next !== null) {
				ev.preventDefault();
				setMode(tabs[next].dataset.modeTab as Mode, true);
			}
		});
	});

	function syncSliders(): void {
		const m = parseNumber(mEl.value);
		const b = parseNumber(bEl.value);
		if (m.ok) mSlider.value = String(Math.max(-5, Math.min(5, m.value.toNumber())));
		if (b.ok) bSlider.value = String(Math.max(-10, Math.min(10, b.value.toNumber())));
	}

	type Derived =
		| {
				ok: true;
				line: LineEquation;
				points: [Point, Point];
				steps: Step[];
				vertical: boolean;
				noYIntercept: boolean;
		  }
		| { ok: false; message: string };

	function readCoord(
		el: HTMLInputElement,
	): { ok: true; value: Fraction } | { ok: false; message: string } {
		const parsed = parseNumber(el.value);
		if (parsed.ok) return parsed;
		return { ok: false, message: resolveMathError(errors, parsed.error) };
	}

	function derive(): Derived {
		if (mode === 'slope-intercept') {
			const m = readCoord(mEl);
			const b = readCoord(bEl);
			if (!m.ok) return { ok: false, message: m.message };
			if (!b.ok) return { ok: false, message: b.message };
			const mv = (m as { value: Fraction }).value;
			const bv = (b as { value: Fraction }).value;
			const line = lineFromSlopeIntercept(mv, bv);
			return {
				ok: true,
				line,
				points: [
					{ x: new Fraction(0), y: bv },
					{ x: new Fraction(1), y: mv.add(bv) },
				],
				steps: interceptStepsFromSlopeIntercept(mv, bv, strings),
				vertical: false,
				noYIntercept: false,
			};
		}
		if (mode === 'slope-point') {
			const m = readCoord(spMEl);
			const x1 = readCoord(spX1El);
			const y1 = readCoord(spY1El);
			if (!m.ok) return { ok: false, message: m.message };
			if (!x1.ok) return { ok: false, message: x1.message };
			if (!y1.ok) return { ok: false, message: y1.message };
			const mv = (m as { value: Fraction }).value;
			const p: Point = {
				x: (x1 as { value: Fraction }).value,
				y: (y1 as { value: Fraction }).value,
			};
			const line = lineFromSlopePoint(mv, p);
			return {
				ok: true,
				line,
				points: [p, { x: p.x.add(new Fraction(1)), y: p.y.add(mv) }],
				steps: interceptStepsFromSlopePoint(mv, p, strings),
				vertical: false,
				noYIntercept: false,
			};
		}
		if (mode === 'two-points') {
			const x1 = readCoord(x1El);
			const y1 = readCoord(y1El);
			const x2 = readCoord(x2El);
			const y2 = readCoord(y2El);
			for (const r of [x1, y1, x2, y2]) {
				if (!r.ok) return { ok: false, message: r.message };
			}
			const a: Point = {
				x: (x1 as { value: Fraction }).value,
				y: (y1 as { value: Fraction }).value,
			};
			const b: Point = {
				x: (x2 as { value: Fraction }).value,
				y: (y2 as { value: Fraction }).value,
			};
			if (a.x.equals(b.x) && a.y.equals(b.y)) {
				return {
					ok: false,
					message: tpl(strings, 'errorDistinctPoints'),
				};
			}
			const line = lineFromPoints(a, b);
			if (line === null) {
				return {
					ok: false,
					message: tpl(strings, 'errorDistinctPoints'),
				};
			}
			return {
				ok: true,
				line,
				points: [a, b],
				steps: interceptStepsFromTwoPoints(a, b, strings),
				vertical: line.slope === null,
				noYIntercept: false,
			};
		}
		// convert / y-intercept: equation input.
		const raw = mode === 'convert' ? convertEl.value : yintEl.value;
		const parsed = parseEquation(raw);
		if (!parsed.ok) return { ok: false, message: resolveMathError(errors, parsed.error) };
		const eq = parsed.equation;
		if (eq.kind === 'degenerate-all') {
			return {
				ok: false,
				message: tpl(strings, 'errorDegenerateAll'),
			};
		}
		if (eq.kind === 'degenerate-none') {
			return {
				ok: false,
				message: tpl(strings, 'errorDegenerateNone'),
			};
		}
		const line = parsedEquationToLine(eq);
		if (!line) {
			return {
				ok: false,
				message: tpl(strings, 'errorNoUniqueLine'),
			};
		}
		const vertical = line.slope === null;
		const points: [Point, Point] = vertical
			? [
					{ x: line.xIntercept as Fraction, y: new Fraction(0) },
					{ x: line.xIntercept as Fraction, y: new Fraction(1) },
				]
			: [
					{ x: new Fraction(0), y: line.yIntercept as Fraction },
					{
						x: new Fraction(1),
						y: (line.slope as Fraction).add(line.yIntercept as Fraction),
					},
				];
		return {
			ok: true,
			line,
			points,
			steps:
				mode === 'convert'
					? interceptStepsFromParsed(eq, line, strings)
					: yInterceptStepsFromParsed(eq, line, strings),
			vertical,
			noYIntercept: mode === 'y-intercept' && vertical,
		};
	}

	function showError(message: string): void {
		errorEl.textContent = message;
		errorEl.hidden = false;
		contentEl.hidden = true;
		emptyEl.hidden = false;
		emptyEl.textContent = tpl(strings, 'errorEmpty');
		stepsEmpty.hidden = false;
		stepsList.innerHTML = '';
		stepsList.hidden = true;
		graph.render({
			points: null,
			kind: 'none',
			slopeLabel: null,
			rise: null,
			run: null,
			draggable: false,
			clickToPlace: false,
		});
		graphDesc.textContent = tpl(strings, 'graphDescEmpty');
		lastGood = null;
	}

	function clearError(): void {
		errorEl.textContent = '';
		errorEl.hidden = true;
	}

	function renderGraphState(
		points: [Point, Point],
		line: LineEquation,
		vertical: boolean,
	): void {
		const kind: GraphState['kind'] = vertical
			? 'vertical'
			: line.slope !== null && line.slope.isZero()
				? 'horizontal'
				: 'line';
		const rise = points[1].y.sub(points[0].y).toNumber();
		const run = points[1].x.sub(points[0].x).toNumber();
		graph.render({
			points: [
				{ x: points[0].x.toNumber(), y: points[0].y.toNumber() },
				{ x: points[1].x.toNumber(), y: points[1].y.toNumber() },
			],
			kind,
			slopeLabel: line.slope ? line.slope.toString() : null,
			equationLabel: line.slopeIntercept ?? line.standard,
			intercepts: {
				x: line.xIntercept
					? {
							value: line.xIntercept.toNumber(),
							label: `(${display(line.xIntercept)}, 0)`,
						}
					: null,
				y: line.yIntercept
					? {
							value: line.yIntercept.toNumber(),
							label: `(0, ${display(line.yIntercept)})`,
						}
					: null,
			},
			rise: kind === 'line' || kind === 'horizontal' ? rise : null,
			run: kind === 'line' || kind === 'horizontal' ? run : null,
			draggable: false,
			clickToPlace: false,
		});
	}

	function renderResults(
		line: LineEquation,
		vertical: boolean,
		noYIntercept: boolean,
	): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		if (noYIntercept) {
			primaryEl.textContent = tpl(strings, 'primaryNoYIntercept');
			primaryNoteEl.textContent = tpl(strings, 'noteNoYIntercept');
		} else if (vertical) {
			primaryEl.textContent = line.standard;
			primaryNoteEl.textContent = tpl(strings, 'noteVertical');
		} else {
			primaryEl.textContent = line.slopeIntercept as string;
			const m = line.slope as Fraction;
			primaryNoteEl.textContent = m.isZero()
				? tpl(strings, 'noteHorizontal')
				: m.isNegative()
					? tpl(strings, 'noteNegative')
					: tpl(strings, 'notePositive');
		}

		const set = (id: string, value: string) => {
			const el = rootEl.querySelector(`#${id}`);
			if (el) el.textContent = value;
		};
		set(
			'if-res-slope',
			line.slope
				? line.slope.isInteger()
					? line.slope.toString()
					: tpl(strings, 'detailSlopeApprox', {
							slope: line.slope.toString(),
							decimal: formatDecimal(line.slope.toNumber()),
						})
				: tpl(strings, 'detailSlopeUndefined'),
		);
		set(
			'if-res-y-intercept',
			line.yIntercept ? line.yIntercept.toString() : '—',
		);
		if (line.xIntercept) {
			set('if-res-x-intercept', line.xIntercept.toString());
		} else if (
			!vertical &&
			line.slope !== null &&
			line.slope.isZero() &&
			line.yIntercept !== null &&
			line.yIntercept.isZero()
		) {
			set('if-res-x-intercept', tpl(strings, 'detailXInterceptEvery'));
		} else {
			set('if-res-x-intercept', '—');
		}
		set('if-res-standard', line.standard);
		set('if-res-point-slope', line.pointSlope ?? '—');
		set(
			'if-res-classification',
			vertical
				? tpl(strings, 'classificationVertical')
				: line.slope !== null && line.slope.isZero()
					? tpl(strings, 'classificationZero')
					: line.slope !== null && line.slope.isNegative()
						? tpl(strings, 'classificationNegative')
						: tpl(strings, 'classificationPositive'),
		);

		if (vertical) {
			graphDesc.textContent = tpl(strings, 'graphDescVertical', {
				equation: line.standard,
			});
		} else {
			graphDesc.textContent = line.xIntercept
				? tpl(strings, 'graphDescLine', {
						equation: line.slopeIntercept as string,
						yInt: display(line.yIntercept as Fraction),
						xInt: display(line.xIntercept),
					})
				: tpl(strings, 'graphDescLineNoXInt', {
						equation: line.slopeIntercept as string,
						yInt: display(line.yIntercept as Fraction),
					});
		}
	}

	function renderSteps(steps: Step[]): void {
		stepsEmpty.hidden = true;
		stepsList.hidden = false;
		stepsList.innerHTML = '';
		for (const step of steps) {
			const li = document.createElement('li');
			const title = document.createElement('span');
			title.className = 'step-title';
			title.textContent = step.title;
			li.appendChild(title);
			for (const key of ['formula', 'substitution', 'detail', 'result'] as const) {
				const value = step[key];
				if (!value) continue;
				const p = document.createElement('p');
				p.className = 'step-math';
				p.textContent = value;
				li.appendChild(p);
			}
			stepsList.appendChild(li);
		}
	}

	function recompute(announce: boolean): void {
		const derived = derive();
		if (!derived.ok) {
			showError(derived.message);
			return;
		}
		lastGood = {
			line: derived.line,
			points: derived.points,
			steps: derived.steps,
			vertical: derived.vertical,
			noYIntercept: derived.noYIntercept,
		};
		renderResults(
			derived.line,
			derived.vertical,
			derived.noYIntercept,
		);
		renderGraphState(derived.points, derived.line, derived.vertical);
		renderSteps(derived.steps);
		if (announce) {
			statusEl.textContent = derived.noYIntercept
				? tpl(strings, 'statusNoYIntercept')
				: derived.vertical
					? tpl(strings, 'statusVertical', {
							equation: derived.line.standard,
						})
					: tpl(strings, 'statusResult', {
							equation: derived.line.slopeIntercept as string,
						});
		}
	}

	calcBtn.addEventListener('click', () => {
		calculated = true;
		recompute(true);
	});

	resetBtn.addEventListener('click', () => {
		calculated = false;
		lastGood = null;
		for (const el of [mEl, bEl, spMEl, spX1El, spY1El, x1El, y1El, x2El, y2El, convertEl, yintEl]) {
			el.value = '';
		}
		mSlider.value = '0';
		bSlider.value = '0';
		clearError();
		contentEl.hidden = true;
		emptyEl.hidden = false;
		emptyEl.textContent = ui(strings, 'resultEmptyInitial');
		stepsEmpty.hidden = false;
		stepsList.innerHTML = '';
		stepsList.hidden = true;
		statusEl.textContent = tpl(strings, 'statusReset');
		graph.render({
			points: null,
			kind: 'none',
			slopeLabel: null,
			rise: null,
			run: null,
			draggable: false,
			clickToPlace: false,
		});
		graphDesc.textContent = tpl(strings, 'graphDescEmpty');
	});

	tryBtn.addEventListener('click', () => {
		loadDefaultExample();
	});

	function loadDefaultExample(): void {
		setMode('slope-intercept');
		mEl.value = '3';
		bEl.value = '1';
		syncSliders();
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	// "Try This Example" buttons on worked-example cards (anywhere on page).
	// The card carries two points on the line; this calculator loads them
	// as slope + point (the first point with the slope between the two).
	document.addEventListener('click', (ev) => {
		const btn = (ev.target as HTMLElement).closest('[data-try-example]');
		if (!btn) return;
		const el = btn as HTMLElement;
		const x1 = parseNumber(el.dataset.x1 ?? '');
		const y1 = parseNumber(el.dataset.y1 ?? '');
		const x2 = parseNumber(el.dataset.x2 ?? '');
		const y2 = parseNumber(el.dataset.y2 ?? '');
		if (!x1.ok || !y1.ok || !x2.ok || !y2.ok) return;
		const a: Point = { x: x1.value, y: y1.value };
		const b: Point = { x: x2.value, y: y2.value };
		if (a.x.equals(b.x) && a.y.equals(b.y)) return;
		if (a.x.equals(b.x)) {
			// Vertical line: show it in two-points mode.
			setMode('two-points');
			x1El.value = a.x.toString();
			y1El.value = a.y.toString();
			x2El.value = b.x.toString();
			y2El.value = b.y.toString();
		} else {
			const slope = b.y.sub(a.y).div(b.x.sub(a.x));
			setMode('slope-point');
			spMEl.value = slope.toString();
			spX1El.value = a.x.toString();
			spY1El.value = a.y.toString();
		}
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const { line } = lastGood;
		const lines = [
			tpl(strings, 'copyTitle'),
			line.slopeIntercept
				? tpl(strings, 'copySlopeIntercept', {
						equation: line.slopeIntercept,
					})
				: tpl(strings, 'copyLineNoForm', { equation: line.standard }),
			line.slope
				? tpl(strings, 'copySlope', { slope: line.slope.toString() })
				: tpl(strings, 'copySlopeUndefined'),
			line.yIntercept
				? tpl(strings, 'copyYIntercept', {
						value: line.yIntercept.toString(),
					})
				: tpl(strings, 'copyYInterceptEmpty'),
			line.xIntercept
				? tpl(strings, 'copyXIntercept', {
						value: line.xIntercept.toString(),
					})
				: tpl(strings, 'copyXInterceptEmpty'),
			tpl(strings, 'copyStandard', { equation: line.standard }),
			line.pointSlope
				? tpl(strings, 'copyPointSlope', { form: line.pointSlope })
				: tpl(strings, 'copyPointSlopeEmpty'),
		];
		const text = lines.join('\n');
		try {
			await navigator.clipboard.writeText(text);
			copyFeedback.textContent = tpl(strings, 'copySuccess');
		} catch {
			const ta = document.createElement('textarea');
			ta.value = text;
			document.body.appendChild(ta);
			ta.select();
			try {
				document.execCommand('copy');
				copyFeedback.textContent = tpl(strings, 'copySuccess');
			} catch {
				copyFeedback.textContent = tpl(strings, 'copyFailed');
			}
			ta.remove();
		}
	});

	// Sliders adjust m and b in the slope-intercept panel.
	mSlider.addEventListener('input', () => {
		mEl.value = mSlider.value;
		if (calculated) recompute(false);
	});
	bSlider.addEventListener('input', () => {
		bEl.value = bSlider.value;
		if (calculated) recompute(false);
	});

	// ---------- Live input ----------
	const liveInputs = [
		mEl,
		bEl,
		spMEl,
		spX1El,
		spY1El,
		x1El,
		y1El,
		x2El,
		y2El,
		convertEl,
		yintEl,
	];
	for (const input of liveInputs) {
		input.addEventListener('input', () => {
			if (!calculated) {
				clearError();
				return;
			}
			recompute(false);
		});
	}

	// ---------- Graph controls ----------
	$('if-zoom-in').addEventListener('click', () => graph.zoomIn());
	$('if-zoom-out').addEventListener('click', () => graph.zoomOut());
	$('if-graph-reset').addEventListener('click', () => graph.resetView());

	// ---------- Mobile: collapse graph + detailed results by default ----------
	if (window.matchMedia('(max-width: 900px)').matches) {
		const gd = document.getElementById('if-graph-details') as HTMLDetailsElement | null;
		const dd = document.getElementById('if-details-details') as HTMLDetailsElement | null;
		if (gd) gd.open = false;
		if (dd) dd.open = false;
	}

	// ---------- Init ----------
	recompute(false);
}
