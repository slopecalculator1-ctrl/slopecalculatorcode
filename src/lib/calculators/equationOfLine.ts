/**
 * equationOfLine.ts — equation of a line calculator wiring (single shared
 * state). Modes: two points, point + slope. The math engine (src/lib/math)
 * is the only place calculations happen; results, graph, steps and copied
 * text are all rendered from the same validated calculation.
 *
 * Step builders and the general-form helper are pure functions (exported
 * for unit tests).
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STRINGS below ({ui} = static labels, {templates} = strings with
 * {placeholders} filled from structured data). The step builders and
 * initEquationOfLineCalculator() take `strings = EN_STRINGS` as an
 * optional last parameter; callers that pass nothing get byte-identical
 * English output. Parse errors from src/lib/math (invalid input text)
 * and the slopeSteps() steps from src/lib/math pass through
 * untranslated: they are shared across calculators and localising
 * them is a later cross-calculator job.
 */
import {
	Fraction,
	parseNumber,
	lineFromPoints,
	lineFromSlopePoint,
	slopeSteps,
	formatDecimal,
	formatPoint,
	type LineEquation,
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
export type EquationOfLineStrings = CalculatorStrings;

/**
 * All user-facing strings this calculator produces, in English.
 * `ui` = static labels (no placeholders). `templates` = strings with
 * {placeholders}, filled from structured data at render time.
 * Placeholder names must never be renamed by translators — the code
 * fills them by name. This object is pasted verbatim into
 * src/i18n/pages/line-equation-calculator/en.json (`calculator`
 * key) via `node --experimental-strip-types
 * scripts/dump-calc-strings.mjs equationOfLine`; never hand-copy it.
 */
export const EN_STRINGS: EquationOfLineStrings = {
	ui: {
		calculatorHeading: 'Equation of a line calculator',
		modeLabel: 'Calculator mode',
		modeTwoPoints: 'Two Points',
		modePointSlope: 'Point & Slope',
		dragTip: 'Tip: drag the points on the graph, or use the arrow keys when a point is focused. The coordinates below update automatically.',
		pointALabel: 'Point A',
		pointBLabel: 'Point B',
		pointLabel: 'Point',
		slopeLabel: 'Slope (m)',
		inputHint: 'Enter a number, decimal, or fraction.',
		pointSlopeHint: 'Enter one point on the line and the slope.',
		calculateButton: 'Calculate',
		resetButton: 'Reset',
		tryExampleButton: 'Try an Example',
		resultsHeading: 'Result',
		resultEmptyInitial: 'Enter the coordinates of two points to calculate the equation of the line.',
		resultLabel: 'Equation of the line',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		zoomInButton: 'Zoom in',
		zoomOutButton: 'Zoom out',
		graphResetButton: 'Reset graph',
		detailsSummary: 'Detailed results',
		detailSlope: 'Slope (m)',
		detailSlopeIntercept: 'Slope-intercept form',
		detailPointSlope: 'Point-slope form',
		detailStandard: 'Standard form',
		detailGeneral: 'General form',
		detailYIntercept: 'Y-intercept (b)',
		detailXIntercept: 'X-intercept',
		detailClassification: 'Classification',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you calculate the equation of the line.',
		graphTitle: 'Line graph',
		graphDescription: 'Interactive graph showing the line. Drag a point to change it, or use the arrow keys when a point is focused.',
		graphAriaLabel: 'Interactive coordinate graph',
		graphEmptyText: 'Enter values to draw the line.',
	},
	templates: {
		errorDistinctPoints: 'Enter two distinct points to determine a unique line.',
		errorEmpty: 'Check the inputs above — the equation of the line cannot be calculated yet.',
		graphDescEmpty: 'No graph is shown yet. Enter valid values to draw the line.',
		graphDescVertical: 'Graph of the vertical line {equation} through {pointA} and {pointB}. The slope is undefined.',
		graphDescLine: 'Graph of the line through {pointA} and {pointB}. Its equation is {equation}.',
		noteVertical: 'Vertical line — the slope is undefined, so there is no slope-intercept or point-slope form.',
		noteHorizontal: 'Horizontal line — the slope is 0.',
		noteNegative: 'Negative slope — the line falls from left to right.',
		notePositive: 'Positive slope — the line rises from left to right.',
		classificationVertical: 'Vertical line',
		classificationZero: 'Zero slope',
		classificationNegative: 'Negative slope',
		classificationPositive: 'Positive slope',
		statusVertical: 'Vertical line {equation}. The slope is undefined.',
		statusResult: 'Equation of the line is {equation}.',
		statusReset: 'Calculator reset. Enter values to calculate the equation of the line.',
		copyTitle: 'Equation of a Line Calculator — CalculatorSlope',
		copyPoints: 'Points: A {pointA}, B {pointB}',
		copySlope: 'Slope: {slope}',
		copySlopeUndefined: 'Slope: undefined',
		copySlopeIntercept: 'Slope-intercept form: {form}',
		copySlopeInterceptEmpty: 'Slope-intercept form: —',
		copyPointSlope: 'Point-slope form: {form}',
		copyPointSlopeEmpty: 'Point-slope form: —',
		copyStandard: 'Standard form: {equation}',
		copyGeneral: 'General form: {equation}',
		copyYIntercept: 'Y-intercept: {value}',
		copyYInterceptEmpty: 'Y-intercept: —',
		copyXIntercept: 'X-intercept: {value}',
		copyXInterceptEmpty: 'X-intercept: —',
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
		stepTitleFindB: 'Step {n}: Find the y-intercept',
		stepFindBFormula: 'b = y₁ − mx₁',
		stepFindBSubstitution: 'b = {y1} − {m} × {x1} = {y1} − {mx1} = {b}',
		stepFindBDetail: 'Substitute the first point into y = mx + b and solve for b.',
		stepFindBResult: 'b = {b}',
		stepTitleGeneralForm: 'Step {n}: Write the standard and general forms',
		stepGeneralFormFormula: '(y₁ − y₂)x + (x₂ − x₁)y = x₂y₁ − x₁y₂',
		stepGeneralFormSubstitution: '({y1} − {y2})x + ({x2} − {x1})y = {x2} × {y1} − {x1} × {y2}',
		stepGeneralFormSubstitutionRaw: '({y1} − {y2})x + ({x2} − {x1})y = {x2} × {y1} − {x1} × {y2} — that is, {raw}',
		stepGeneralFormDetail: 'The general form comes straight from the two points. Simplifying gives the standard form Ax + By = C.',
		stepTitleStateResult: 'Step {n}: State the result',
		stepStateResultDetail: 'All of these forms describe the same line: slope-intercept {slopeIntercept}, point-slope {pointSlope}, and standard form {standard}.',
		stepTitleIdentifyPS: 'Step {n}: Identify the point and the slope',
		stepIdentifyPSDetail: 'The line passes through {point}, so x₁ = {x1} and y₁ = {y1}. The slope is m = {m}.',
		stepIdentifyPSResult: 'Point {point}, m = {m}',
		stepTitleWriteSI: 'Step {n}: Write the slope-intercept form',
		stepWriteSIFormula: 'y = mx + b',
		stepWriteSIDetail: 'Replace m with {m} and b with {b}.',
		stepTitleWritePS: 'Step {n}: Write the point-slope form',
		stepWritePSFormula: 'y − y₁ = m(x − x₁)',
		stepWritePSDetailTwoPoints: 'Use point A {point} as the anchor.',
		stepWritePSDetailPoint: 'Use {point} as the anchor point.',
		stepTitleWriteEquation: 'Step {n}: Write the equation of the line',
		stepIdenticalDetail: 'Two identical points do not determine a unique line, so there is no equation to write.',
		stepIdenticalResult: 'No unique line',
		stepVerticalStateDetail: 'A vertical line has no slope, so it has no slope-intercept or point-slope form. Its equation is {standard}.',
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
	strings: EquationOfLineStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const raw = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(raw, vars);
}

/** Look a static UI label up in `strings` (EN fallback as above). */
function ui(strings: EquationOfLineStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

type Mode = 'two-points' | 'point-slope';

/** Unicode minus sign (U+2212). */
const MINUS = '−';

/** Fraction.toString() with the ASCII hyphen replaced by the Unicode minus. */
function display(f: Fraction): string {
	return f.toString().replace('-', MINUS);
}

function fmtPoint(p: Point): string {
	return `(${display(p.x)}, ${display(p.y)})`;
}

function gcdBig(a: bigint, b: bigint): bigint {
	let x = a < 0n ? -a : a;
	let y = b < 0n ? -b : b;
	while (y !== 0n) {
		const t = x % y;
		x = y;
		y = t;
	}
	return x;
}

function lcmBig(a: bigint, b: bigint): bigint {
	if (a === 0n || b === 0n) return 0n;
	return (a / gcdBig(a, b)) * b;
}

/** Render "Ax + By = C" from integer coefficients (Unicode minus). */
function renderLinearForm(a: bigint, b: bigint, c: bigint): string {
	const term = (coef: bigint, variable: string): string => {
		const abs = coef < 0n ? -coef : coef;
		return abs === 1n ? variable : `${abs.toString()}${variable}`;
	};
	if (b === 0n) {
		if (a === 1n) return `x = ${c.toString()}`;
		if (a === -1n) return `x = ${(-c).toString()}`;
		return `${a.toString()}x = ${c.toString()}`;
	}
	if (a === 0n) {
		if (b === 1n) return `y = ${c.toString()}`;
		if (b === -1n) return `y = ${(-c).toString()}`;
		return `${b.toString()}y = ${c.toString()}`;
	}
	const aTerm = a < 0n ? `${MINUS}${term(a, 'x')}` : term(a, 'x');
	const bTerm =
		b < 0n ? ` ${MINUS} ${term(b, 'y')}` : ` + ${term(b, 'y')}`;
	const right = c < 0n ? `${MINUS}${(-c).toString()}` : c.toString();
	return `${aTerm}${bTerm} = ${right}`;
}

/**
 * General form of the line through two points:
 * (y₁ − y₂)x + (x₂ − x₁)y = x₂y₁ − x₁y₂, with integer coefficients,
 * simplified by the common divisor and normalized so the x-coefficient
 * is non-negative. Handles vertical lines (x = a) and horizontal lines
 * (y = b). Returns '—' when the points are identical.
 */
export function generalForm(a: Point, b: Point): string {
	const A = a.y.sub(b.y);
	const B = b.x.sub(a.x);
	const C = b.x.mul(a.y).sub(a.x.mul(b.y));
	const den = lcmBig(lcmBig(A.denominator, B.denominator), C.denominator);
	let aInt = A.numerator * (den / A.denominator);
	let bInt = B.numerator * (den / B.denominator);
	let cInt = C.numerator * (den / C.denominator);
	if (aInt === 0n && bInt === 0n && cInt === 0n) return '—';
	const g = gcdBig(gcdBig(aInt, bInt), cInt);
	if (g > 1n) {
		aInt /= g;
		bInt /= g;
		cInt /= g;
	}
	if (aInt < 0n || (aInt === 0n && bInt < 0n)) {
		aInt = -aInt;
		bInt = -bInt;
		cInt = -cInt;
	}
	return renderLinearForm(aInt, bInt, cInt);
}

/**
 * The unsimplified general form with integer coefficients, e.g.
 * "−6x + 3y = 3" for (1, 3) and (4, 9). Null when the coefficients are
 * not integers (fractional coordinates) or the points are identical.
 */
export function generalFormRaw(a: Point, b: Point): string | null {
	const A = a.y.sub(b.y);
	const B = b.x.sub(a.x);
	const C = b.x.mul(a.y).sub(a.x.mul(b.y));
	if (!A.isInteger() || !B.isInteger() || !C.isInteger()) return null;
	const aInt = A.numerator;
	const bInt = B.numerator;
	const cInt = C.numerator;
	if (aInt === 0n && bInt === 0n && cInt === 0n) return null;
	return renderLinearForm(aInt, bInt, cInt);
}

// ---------- Step builders ----------

function findBStep(
	a: Point,
	m: Fraction,
	n: number,
	strings: EquationOfLineStrings = EN_STRINGS,
): Step {
	const b = a.y.sub(m.mul(a.x));
	return {
		title: tpl(strings, 'stepTitleFindB', { n: String(n) }),
		formula: tpl(strings, 'stepFindBFormula'),
		substitution: tpl(strings, 'stepFindBSubstitution', {
			y1: display(a.y),
			m: display(m),
			x1: display(a.x),
			mx1: display(m.mul(a.x)),
			b: display(b),
		}),
		detail: tpl(strings, 'stepFindBDetail'),
		result: tpl(strings, 'stepFindBResult', { b: display(b) }),
	};
}

function generalFormStep(
	a: Point,
	b: Point,
	n: number,
	strings: EquationOfLineStrings = EN_STRINGS,
): Step {
	const raw = generalFormRaw(a, b);
	const simplified = generalForm(a, b);
	const vars = {
		y1: display(a.y),
		y2: display(b.y),
		x2: display(b.x),
		x1: display(a.x),
		raw: raw ?? '',
	};
	return {
		title: tpl(strings, 'stepTitleGeneralForm', { n: String(n) }),
		formula: tpl(strings, 'stepGeneralFormFormula'),
		substitution:
			raw !== null && raw !== simplified
				? tpl(strings, 'stepGeneralFormSubstitutionRaw', vars)
				: tpl(strings, 'stepGeneralFormSubstitution', vars),
		detail: tpl(strings, 'stepGeneralFormDetail'),
		result: simplified,
	};
}

function stateResultStep(
	line: LineEquation,
	n: number,
	strings: EquationOfLineStrings = EN_STRINGS,
): Step {
	return {
		title: tpl(strings, 'stepTitleStateResult', { n: String(n) }),
		detail: tpl(strings, 'stepStateResultDetail', {
			slopeIntercept: line.slopeIntercept as string,
			pointSlope: line.pointSlope as string,
			standard: line.standard,
		}),
		result: line.slopeIntercept as string,
	};
}

export function equationStepsFromTwoPoints(
	a: Point,
	b: Point,
	strings: EquationOfLineStrings = EN_STRINGS,
): Step[] {
	const steps = slopeSteps(a, b);
	const n = steps.length + 1;
	const line = lineFromPoints(a, b);
	if (line === null) {
		steps.push({
			title: tpl(strings, 'stepTitleWriteEquation', { n: String(n) }),
			detail: tpl(strings, 'stepIdenticalDetail'),
			result: tpl(strings, 'stepIdenticalResult'),
		});
		return steps;
	}
	if (line.slope === null) {
		steps.push(
			generalFormStep(a, b, n, strings),
			{
				title: tpl(strings, 'stepTitleStateResult', { n: String(n + 1) }),
				detail: tpl(strings, 'stepVerticalStateDetail', {
					standard: line.standard,
				}),
				result: line.standard,
			},
		);
		return steps;
	}
	const m = line.slope;
	steps.push(
		findBStep(a, m, n, strings),
		{
			title: tpl(strings, 'stepTitleWriteSI', { n: String(n + 1) }),
			formula: tpl(strings, 'stepWriteSIFormula'),
			detail: tpl(strings, 'stepWriteSIDetail', {
				m: display(m),
				b: display(line.yIntercept as Fraction),
			}),
			result: line.slopeIntercept as string,
		},
		{
			title: tpl(strings, 'stepTitleWritePS', { n: String(n + 2) }),
			formula: tpl(strings, 'stepWritePSFormula'),
			substitution: line.pointSlope as string,
			detail: tpl(strings, 'stepWritePSDetailTwoPoints', {
				point: fmtPoint(a),
			}),
			result: line.pointSlope as string,
		},
		generalFormStep(a, b, n + 3, strings),
		stateResultStep(line, n + 4, strings),
	);
	return steps;
}

export function equationStepsFromPointSlope(
	m: Fraction,
	p: Point,
	strings: EquationOfLineStrings = EN_STRINGS,
): Step[] {
	const line = lineFromSlopePoint(m, p);
	const b = line.yIntercept as Fraction;
	const q: Point = { x: p.x.add(new Fraction(1)), y: p.y.add(m) };
	return [
		{
			title: tpl(strings, 'stepTitleIdentifyPS', { n: '1' }),
			detail: tpl(strings, 'stepIdentifyPSDetail', {
				point: fmtPoint(p),
				x1: display(p.x),
				y1: display(p.y),
				m: display(m),
			}),
			result: tpl(strings, 'stepIdentifyPSResult', {
				point: fmtPoint(p),
				m: display(m),
			}),
		},
		findBStep(p, m, 2, strings),
		{
			title: tpl(strings, 'stepTitleWriteSI', { n: '3' }),
			formula: tpl(strings, 'stepWriteSIFormula'),
			detail: tpl(strings, 'stepWriteSIDetail', {
				m: display(m),
				b: display(b),
			}),
			result: line.slopeIntercept as string,
		},
		{
			title: tpl(strings, 'stepTitleWritePS', { n: '4' }),
			formula: tpl(strings, 'stepWritePSFormula'),
			substitution: line.pointSlope as string,
			detail: tpl(strings, 'stepWritePSDetailPoint', {
				point: fmtPoint(p),
			}),
			result: line.pointSlope as string,
		},
		generalFormStep(p, q, 5, strings),
		stateResultStep(line, 6, strings),
	];
}

// ---------- Wiring ----------

export function initEquationOfLineCalculator(
	root: HTMLElement | null,
	strings: EquationOfLineStrings = EN_STRINGS,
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

	const x1El = $<HTMLInputElement>('el-x1');
	const y1El = $<HTMLInputElement>('el-y1');
	const x2El = $<HTMLInputElement>('el-x2');
	const y2El = $<HTMLInputElement>('el-y2');
	const psX1El = $<HTMLInputElement>('el-ps-x1');
	const psY1El = $<HTMLInputElement>('el-ps-y1');
	const psMEl = $<HTMLInputElement>('el-ps-m');
	const calcBtn = $<HTMLButtonElement>('el-calculate-btn');
	const resetBtn = $<HTMLButtonElement>('el-reset-btn');
	const tryBtn = $<HTMLButtonElement>('el-try-example-btn');
	const errorEl = $('el-calc-error');
	const statusEl = $('el-result-status');
	const emptyEl = $('el-result-empty');
	const contentEl = $('el-result-content');
	const primaryEl = $('el-primary');
	const primaryNoteEl = $('el-primary-note');
	const copyBtn = $<HTMLButtonElement>('el-copy-btn');
	const copyFeedback = $('el-copy-feedback');
	const graphContainer = $('el-graph-container');
	const graphDesc = $('el-graph-desc');
	const stepsList = $('el-steps-list');
	const stepsEmpty = $('el-steps-empty');

	let mode: Mode = 'two-points';
	let calculated = true;
	let lastGood: {
		line: LineEquation;
		points: [Point, Point];
		steps: Step[];
		vertical: boolean;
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
			onPointChange: (index, p) => {
				const point: Point = {
					x: Fraction.fromDecimalString(String(Math.round(p.x * 100) / 100)),
					y: Fraction.fromDecimalString(String(Math.round(p.y * 100) / 100)),
				};
				applyPoint(index, point);
				if (calculated) recompute(false);
			},
			onPointPlace: () => {},
		},
		graphLabels,
	);

	function setMode(next: Mode, focusTab = false): void {
		if (lastGood) {
			const [a, b] = lastGood.points;
			if (next === 'two-points') {
				x1El.value = a.x.toString();
				y1El.value = a.y.toString();
				x2El.value = b.x.toString();
				y2El.value = b.y.toString();
			} else {
				psX1El.value = a.x.toString();
				psY1El.value = a.y.toString();
				if (lastGood.line.slope !== null) {
					psMEl.value = lastGood.line.slope.toString();
				}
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

	/** Write a dragged graph point back into the current mode's inputs. */
	function applyPoint(index: 0 | 1, point: Point): void {
		if (mode === 'two-points') {
			if (index === 0) {
				x1El.value = point.x.toString();
				y1El.value = point.y.toString();
			} else {
				x2El.value = point.x.toString();
				y2El.value = point.y.toString();
			}
			return;
		}
		// Point-slope mode: the anchor is the first point; the second point
		// is derived from the slope, so dragging it changes the slope.
		if (!lastGood) return;
		const anchor = lastGood.points[0];
		if (index === 0) {
			psX1El.value = point.x.toString();
			psY1El.value = point.y.toString();
			return;
		}
		const run = point.x.sub(anchor.x);
		if (run.isZero()) {
			// Directly above the anchor: the slope would be undefined.
			// Leave the slope unchanged rather than showing an error
			// mid-drag; moving the pointer away resumes updating.
			return;
		}
		const slope = point.y.sub(anchor.y).div(run);
		psMEl.value = slope.toString();
	}

	type Derived =
		| {
				ok: true;
				line: LineEquation;
				points: [Point, Point];
				steps: Step[];
				vertical: boolean;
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
				steps: equationStepsFromTwoPoints(a, b, strings),
				vertical: line.slope === null,
			};
		}
		const x1 = readCoord(psX1El);
		const y1 = readCoord(psY1El);
		const m = readCoord(psMEl);
		if (!x1.ok) return { ok: false, message: x1.message };
		if (!y1.ok) return { ok: false, message: y1.message };
		if (!m.ok) return { ok: false, message: m.message };
		const p: Point = {
			x: (x1 as { value: Fraction }).value,
			y: (y1 as { value: Fraction }).value,
		};
		const mv = (m as { value: Fraction }).value;
		const line = lineFromSlopePoint(mv, p);
		return {
			ok: true,
			line,
			points: [p, { x: p.x.add(new Fraction(1)), y: p.y.add(mv) }],
			steps: equationStepsFromPointSlope(mv, p, strings),
			vertical: false,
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
			draggable: true,
			draggableIndex: [true, true],
			clickToPlace: false,
		});
	}

	function renderResults(
		line: LineEquation,
		points: [Point, Point],
		vertical: boolean,
	): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		if (vertical) {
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
			'el-res-slope',
			line.slope
				? line.slope.isInteger()
					? line.slope.toString()
					: tpl(strings, 'detailSlopeApprox', {
							slope: line.slope.toString(),
							decimal: formatDecimal(line.slope.toNumber()),
						})
				: tpl(strings, 'detailSlopeUndefined'),
		);
		set('el-res-slope-intercept', line.slopeIntercept ?? '—');
		set('el-res-point-slope', line.pointSlope ?? '—');
		set('el-res-standard', line.standard);
		set('el-res-general', generalForm(points[0], points[1]));
		set(
			'el-res-y-intercept',
			line.yIntercept ? line.yIntercept.toString() : '—',
		);
		if (line.xIntercept) {
			set('el-res-x-intercept', line.xIntercept.toString());
		} else if (
			!vertical &&
			line.slope !== null &&
			line.slope.isZero() &&
			line.yIntercept !== null &&
			line.yIntercept.isZero()
		) {
			set('el-res-x-intercept', tpl(strings, 'detailXInterceptEvery'));
		} else {
			set('el-res-x-intercept', '—');
		}
		set(
			'el-res-classification',
			vertical
				? tpl(strings, 'classificationVertical')
				: line.slope !== null && line.slope.isZero()
					? tpl(strings, 'classificationZero')
					: line.slope !== null && line.slope.isNegative()
						? tpl(strings, 'classificationNegative')
						: tpl(strings, 'classificationPositive'),
		);

		const [a, b] = points;
		if (vertical) {
			graphDesc.textContent = tpl(strings, 'graphDescVertical', {
				equation: line.standard,
				pointA: formatPoint(a),
				pointB: formatPoint(b),
			});
		} else {
			graphDesc.textContent = tpl(strings, 'graphDescLine', {
				pointA: formatPoint(a),
				pointB: formatPoint(b),
				equation: line.slopeIntercept as string,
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
		};
		renderResults(derived.line, derived.points, derived.vertical);
		renderGraphState(derived.points, derived.line, derived.vertical);
		renderSteps(derived.steps);
		if (announce) {
			statusEl.textContent = derived.vertical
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
		for (const el of [x1El, y1El, x2El, y2El, psX1El, psY1El, psMEl]) {
			el.value = '';
		}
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
		setMode('two-points');
		x1El.value = '1';
		y1El.value = '3';
		x2El.value = '4';
		y2El.value = '9';
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	// "Try This Example" buttons on worked-example cards (anywhere on page).
	// The card carries two points on the line; this calculator loads them
	// directly into two-points mode.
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
		setMode('two-points');
		x1El.value = a.x.toString();
		y1El.value = a.y.toString();
		x2El.value = b.x.toString();
		y2El.value = b.y.toString();
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const { line, points } = lastGood;
		const lines = [
			tpl(strings, 'copyTitle'),
			tpl(strings, 'copyPoints', {
				pointA: formatPoint(points[0]),
				pointB: formatPoint(points[1]),
			}),
			line.slope
				? tpl(strings, 'copySlope', { slope: line.slope.toString() })
				: tpl(strings, 'copySlopeUndefined'),
			line.slopeIntercept
				? tpl(strings, 'copySlopeIntercept', {
						form: line.slopeIntercept,
					})
				: tpl(strings, 'copySlopeInterceptEmpty'),
			line.pointSlope
				? tpl(strings, 'copyPointSlope', { form: line.pointSlope })
				: tpl(strings, 'copyPointSlopeEmpty'),
			tpl(strings, 'copyStandard', { equation: line.standard }),
			tpl(strings, 'copyGeneral', {
				equation: generalForm(points[0], points[1]),
			}),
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

	// ---------- Live input ----------
	const liveInputs = [x1El, y1El, x2El, y2El, psX1El, psY1El, psMEl];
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
	$('el-zoom-in').addEventListener('click', () => graph.zoomIn());
	$('el-zoom-out').addEventListener('click', () => graph.zoomOut());
	$('el-graph-reset').addEventListener('click', () => graph.resetView());

	// ---------- Mobile: collapse graph + detailed results by default ----------
	if (window.matchMedia('(max-width: 900px)').matches) {
		const gd = document.getElementById('el-graph-details') as HTMLDetailsElement | null;
		const dd = document.getElementById('el-details-details') as HTMLDetailsElement | null;
		if (gd) gd.open = false;
		if (dd) dd.open = false;
	}

	// ---------- Init ----------
	recompute(false);
}
