/**
 * pointSlope.ts — point-slope form calculator wiring (single shared state).
 * Modes: point + slope, two points. The math engine (src/lib/math) is the
 * only place calculations happen; results, graph, steps and copied text
 * are all rendered from the same validated calculation.
 *
 * Step builders are pure functions (exported for unit tests).
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STRINGS below ({ui} = static labels, {templates} = strings with
 * {placeholders} filled from structured data). The step builders and
 * initPointSlopeCalculator() take `strings = EN_STRINGS` as an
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
export type PointSlopeStrings = CalculatorStrings;

/**
 * All user-facing strings this calculator produces, in English.
 * `ui` = static labels (no placeholders). `templates` = strings with
 * {placeholders}, filled from structured data at render time.
 * Placeholder names must never be renamed by translators — the code
 * fills them by name. This object is pasted verbatim into
 * src/i18n/pages/point-slope-form-calculator/en.json (`calculator`
 * key) via `node --experimental-strip-types
 * scripts/dump-calc-strings.mjs pointSlope`; never hand-copy it.
 */
export const EN_STRINGS: PointSlopeStrings = {
	ui: {
		calculatorHeading: 'Point slope form calculator',
		modeLabel: 'Calculator mode',
		modePointSlope: 'Point & Slope',
		modeTwoPoints: 'Two Points',
		dragTip: 'Tip: drag the anchor point on the graph, or use the arrow keys when it is focused. The coordinates below update automatically.',
		pointLabel: 'Point',
		pointALabel: 'Point A',
		pointBLabel: 'Point B',
		slopeLabel: 'Slope (m)',
		slopeSliderLabel: 'Adjust slope (m)',
		inputHint: 'Enter a number, decimal, or fraction.',
		twoPointsHint: 'Enter the coordinates of two points on the line.',
		calculateButton: 'Calculate',
		resetButton: 'Reset',
		tryExampleButton: 'Try an Example',
		resultsHeading: 'Result',
		resultEmptyInitial: 'Enter a point and a slope to calculate the point-slope form.',
		resultLabel: 'Point-slope form',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		zoomInButton: 'Zoom in',
		zoomOutButton: 'Zoom out',
		graphResetButton: 'Reset graph',
		detailsSummary: 'Detailed results',
		detailSlope: 'Slope (m)',
		detailSlopeIntercept: 'Slope-intercept form',
		detailStandard: 'Standard form',
		detailYIntercept: 'Y-intercept (b)',
		detailXIntercept: 'X-intercept',
		detailClassification: 'Classification',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you calculate the point-slope form.',
		graphTitle: 'Line graph',
		graphDescription: 'Interactive graph showing the line. Drag a point to change it, or use the arrow keys when a point is focused.',
		graphAriaLabel: 'Interactive coordinate graph',
		graphEmptyText: 'Enter values to draw the line.',
	},
	templates: {
		errorDistinctPoints: 'Enter two distinct points to determine a unique line.',
		errorEmpty: 'Check the inputs above — the point-slope form cannot be calculated yet.',
		graphDescEmpty: 'No graph is shown yet. Enter valid values to draw the line.',
		graphDescVertical: 'Graph of the vertical line {equation} through the anchor point {anchor}. It has no point-slope form.',
		graphDescLine: 'Graph of the line through the anchor point {anchor} with slope {slope}. Its point-slope form is {equation}.',
		noteVertical: 'A vertical line has no finite slope, so it has no point-slope form. The line is x = the anchor point’s x-coordinate.',
		noteHorizontal: 'Horizontal line — the slope is 0.',
		noteNegative: 'Negative slope — the line falls from left to right.',
		notePositive: 'Positive slope — the line rises from left to right.',
		classificationVertical: 'Vertical line',
		classificationZero: 'Zero slope',
		classificationNegative: 'Negative slope',
		classificationPositive: 'Positive slope',
		statusVertical: 'Vertical line {equation}. It has no point-slope form.',
		statusResult: 'Point-slope form is {equation}.',
		statusReset: 'Calculator reset. Enter values to calculate the point-slope form.',
		copyTitle: 'Point Slope Form Calculator — CalculatorSlope',
		copyAnchor: 'Anchor point: {point}',
		copyPointSlope: 'Point-slope form: {equation}',
		copyLineNoForm: 'Line: {equation} (no point-slope form)',
		copySlope: 'Slope: {slope}',
		copySlopeUndefined: 'Slope: undefined',
		copySlopeIntercept: 'Slope-intercept form: {form}',
		copySlopeInterceptEmpty: 'Slope-intercept form: —',
		copyStandard: 'Standard form: {equation}',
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
		stepTitleIdentifyPS: 'Step {n}: Identify the point and the slope',
		stepIdentifyPSDetail: 'The line passes through {point}, so x₁ = {x1} and y₁ = {y1}. The slope is m = {m}.',
		stepIdentifyPSResult: 'Point {point}, m = {m}',
		stepTitleWritePS: 'Step {n}: Write the point-slope form',
		stepWritePSFormula: 'y − y₁ = m(x − x₁)',
		stepWritePSDetail: 'Point-slope form is built around one known point (x₁, y₁) and the slope m.',
		stepWritePSResult: 'y − y₁ = m(x − x₁)',
		stepTitleSubstitutePS: 'Step {n}: Substitute the point and the slope',
		stepSubstitutePSDetail: 'Replace x₁ with {x1}, y₁ with {y1} and m with {m}.',
		stepTitleConvert: 'Step {n}: Convert to slope-intercept form',
		stepConvertDetail: 'Add y₁ to both sides to solve for y, then combine the constant terms.',
		stepTitleStateResult: 'Step {n}: State the result',
		stepStateResultDetail: 'The point-slope form is {pointSlope}. The same line in slope-intercept form is {slopeIntercept}, and in standard form it is {standard}.',
		stepIdenticalDetail: 'Two identical points do not determine a unique line, so there is no point-slope form to write.',
		stepIdenticalResult: 'No unique line',
		stepVerticalDetail: 'A vertical line has no finite slope, so it has no point-slope form. The line is {standard}.',
		stepVerticalResult: 'No point-slope form',
		stepWritePSAnchorDetail: 'Use either point as the anchor. With point A {pointA}: replace x₁ with {x1}, y₁ with {y1} and m with {m}.',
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
	strings: PointSlopeStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const raw = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(raw, vars);
}

/** Look a static UI label up in `strings` (EN fallback as above). */
function ui(strings: PointSlopeStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

type Mode = 'point-slope' | 'two-points';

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

/**
 * Expansion of m(x − x₁) + y₁, before combining the constants, e.g.
 * "y = 3x − 6 + 5" or "y = −1/2x − 1 + 4".
 */
function expandPointSlope(m: Fraction, p: Point): string {
	const mx1 = m.mul(p.x);
	const constPart = mx1.isZero()
		? ''
		: mx1.isNegative()
			? ` + ${display(mx1.abs())}`
			: ` ${MINUS} ${display(mx1)}`;
	const yPart = p.y.isZero()
		? ''
		: p.y.isNegative()
			? ` ${MINUS} ${display(p.y.abs())}`
			: ` + ${display(p.y)}`;
	return `y = ${mxTerm(m)}${constPart}${yPart}`;
}

// ---------- Step builders ----------

export function pointSlopeStepsFromPointSlope(
	m: Fraction,
	p: Point,
	strings: PointSlopeStrings = EN_STRINGS,
): Step[] {
	const line = lineFromSlopePoint(m, p);
	const b = line.yIntercept as Fraction;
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
		{
			title: tpl(strings, 'stepTitleWritePS', { n: '2' }),
			formula: tpl(strings, 'stepWritePSFormula'),
			detail: tpl(strings, 'stepWritePSDetail'),
			result: tpl(strings, 'stepWritePSResult'),
		},
		{
			title: tpl(strings, 'stepTitleSubstitutePS', { n: '3' }),
			substitution: line.pointSlope as string,
			detail: tpl(strings, 'stepSubstitutePSDetail', {
				x1: display(p.x),
				y1: display(p.y),
				m: display(m),
			}),
			result: line.pointSlope as string,
		},
		{
			title: tpl(strings, 'stepTitleConvert', { n: '4' }),
			substitution: expandPointSlope(m, p),
			detail: tpl(strings, 'stepConvertDetail'),
			result: line.slopeIntercept as string,
		},
		{
			title: tpl(strings, 'stepTitleStateResult', { n: '5' }),
			detail: tpl(strings, 'stepStateResultDetail', {
				pointSlope: line.pointSlope as string,
				slopeIntercept: line.slopeIntercept as string,
				standard: line.standard,
			}),
			result: line.pointSlope as string,
		},
	];
}

export function pointSlopeStepsFromTwoPoints(
	a: Point,
	b: Point,
	strings: PointSlopeStrings = EN_STRINGS,
): Step[] {
	const steps = slopeSteps(a, b);
	const n = steps.length + 1;
	const line = lineFromPoints(a, b);
	if (line === null) {
		steps.push({
			title: tpl(strings, 'stepTitleWritePS', { n: String(n) }),
			detail: tpl(strings, 'stepIdenticalDetail'),
			result: tpl(strings, 'stepIdenticalResult'),
		});
		return steps;
	}
	if (line.slope === null) {
		steps.push({
			title: tpl(strings, 'stepTitleWritePS', { n: String(n) }),
			detail: tpl(strings, 'stepVerticalDetail', {
				standard: line.standard,
			}),
			result: tpl(strings, 'stepVerticalResult'),
		});
		return steps;
	}
	const m = line.slope;
	steps.push(
		{
			title: tpl(strings, 'stepTitleWritePS', { n: String(n) }),
			formula: tpl(strings, 'stepWritePSFormula'),
			substitution: line.pointSlope as string,
			detail: tpl(strings, 'stepWritePSAnchorDetail', {
				pointA: fmtPoint(a),
				x1: display(a.x),
				y1: display(a.y),
				m: display(m),
			}),
			result: line.pointSlope as string,
		},
		{
			title: tpl(strings, 'stepTitleConvert', { n: String(n + 1) }),
			substitution: expandPointSlope(m, a),
			detail: tpl(strings, 'stepConvertDetail'),
			result: line.slopeIntercept as string,
		},
		{
			title: tpl(strings, 'stepTitleStateResult', { n: String(n + 2) }),
			detail: tpl(strings, 'stepStateResultDetail', {
				pointSlope: line.pointSlope as string,
				slopeIntercept: line.slopeIntercept as string,
				standard: line.standard,
			}),
			result: line.pointSlope as string,
		},
	);
	return steps;
}

// ---------- Wiring ----------

export function initPointSlopeCalculator(
	root: HTMLElement | null,
	strings: PointSlopeStrings = EN_STRINGS,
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

	const x1El = $<HTMLInputElement>('ps-x1');
	const y1El = $<HTMLInputElement>('ps-y1');
	const mEl = $<HTMLInputElement>('ps-m');
	const mSlider = $<HTMLInputElement>('ps-m-slider');
	const x3El = $<HTMLInputElement>('ps-tp-x1');
	const y3El = $<HTMLInputElement>('ps-tp-y1');
	const x4El = $<HTMLInputElement>('ps-tp-x2');
	const y4El = $<HTMLInputElement>('ps-tp-y2');
	const calcBtn = $<HTMLButtonElement>('ps-calculate-btn');
	const resetBtn = $<HTMLButtonElement>('ps-reset-btn');
	const tryBtn = $<HTMLButtonElement>('ps-try-example-btn');
	const errorEl = $('ps-calc-error');
	const statusEl = $('ps-result-status');
	const emptyEl = $('ps-result-empty');
	const contentEl = $('ps-result-content');
	const primaryEl = $('ps-primary');
	const primaryNoteEl = $('ps-primary-note');
	const copyBtn = $<HTMLButtonElement>('ps-copy-btn');
	const copyFeedback = $('ps-copy-feedback');
	const graphContainer = $('ps-graph-container');
	const graphDesc = $('ps-graph-desc');
	const stepsList = $('ps-steps-list');
	const stepsEmpty = $('ps-steps-empty');

	let mode: Mode = 'point-slope';
	let calculated = true;
	let lastGood: {
		line: LineEquation;
		anchor: Point;
		slope: Fraction | null;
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
			const { anchor, slope, points } = lastGood;
			if (next === 'point-slope') {
				x1El.value = anchor.x.toString();
				y1El.value = anchor.y.toString();
				if (slope !== null) {
					mEl.value = slope.toString();
					syncSlider();
				}
			} else {
				x3El.value = points[0].x.toString();
				y3El.value = points[0].y.toString();
				x4El.value = points[1].x.toString();
				y4El.value = points[1].y.toString();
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

	function syncSlider(): void {
		const m = parseNumber(mEl.value);
		if (m.ok) {
			mSlider.value = String(Math.max(-5, Math.min(5, m.value.toNumber())));
		}
	}

	/** Write a dragged graph point back into the current mode's inputs. */
	function applyPoint(index: 0 | 1, point: Point): void {
		if (mode === 'point-slope') {
			if (index === 0) {
				// Dragging the anchor repositions the line.
				x1El.value = point.x.toString();
				y1El.value = point.y.toString();
			} else {
				// The second graph point is derived from the slope; dragging
				// it is disabled on this page (draggableIndex [true, false]).
			}
			return;
		}
		if (index === 0) {
			x3El.value = point.x.toString();
			y3El.value = point.y.toString();
		} else {
			x4El.value = point.x.toString();
			y4El.value = point.y.toString();
		}
	}

	type Derived =
		| {
				ok: true;
				line: LineEquation;
				anchor: Point;
				slope: Fraction | null;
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
		if (mode === 'point-slope') {
			const x1 = readCoord(x1El);
			const y1 = readCoord(y1El);
			const m = readCoord(mEl);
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
				anchor: p,
				slope: mv,
				points: [p, { x: p.x.add(new Fraction(1)), y: p.y.add(mv) }],
				steps: pointSlopeStepsFromPointSlope(mv, p, strings),
				vertical: false,
			};
		}
		const x1 = readCoord(x3El);
		const y1 = readCoord(y3El);
		const x2 = readCoord(x4El);
		const y2 = readCoord(y4El);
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
			anchor: a,
			slope: line.slope,
			points: [a, b],
			steps: pointSlopeStepsFromTwoPoints(a, b, strings),
			vertical: line.slope === null,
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
			equationLabel: line.pointSlope ?? line.standard,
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
			// Point-slope mode: only the anchor is draggable; the second
			// point follows from the slope. Two-points mode: both drag.
			draggableIndex: mode === 'point-slope' ? [true, false] : [true, true],
			clickToPlace: false,
		});
	}

	function renderResults(
		line: LineEquation,
		vertical: boolean,
		anchor: Point,
	): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		if (vertical) {
			primaryEl.textContent = line.standard;
			primaryNoteEl.textContent = tpl(strings, 'noteVertical');
		} else {
			primaryEl.textContent = line.pointSlope as string;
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
			'ps-res-slope',
			line.slope
				? line.slope.isInteger()
					? line.slope.toString()
					: tpl(strings, 'detailSlopeApprox', {
							slope: line.slope.toString(),
							decimal: formatDecimal(line.slope.toNumber()),
						})
				: tpl(strings, 'detailSlopeUndefined'),
		);
		set('ps-res-slope-intercept', line.slopeIntercept ?? '—');
		set('ps-res-standard', line.standard);
		set(
			'ps-res-y-intercept',
			line.yIntercept ? line.yIntercept.toString() : '—',
		);
		if (line.xIntercept) {
			set('ps-res-x-intercept', line.xIntercept.toString());
		} else if (
			!vertical &&
			line.slope !== null &&
			line.slope.isZero() &&
			line.yIntercept !== null &&
			line.yIntercept.isZero()
		) {
			set('ps-res-x-intercept', tpl(strings, 'detailXInterceptEvery'));
		} else {
			set('ps-res-x-intercept', '—');
		}
		set(
			'ps-res-classification',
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
				anchor: formatPoint(anchor),
			});
		} else {
			graphDesc.textContent = tpl(strings, 'graphDescLine', {
				anchor: formatPoint(anchor),
				slope: line.slope?.toString() ?? '0',
				equation: line.pointSlope as string,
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
			anchor: derived.anchor,
			slope: derived.slope,
			points: derived.points,
			steps: derived.steps,
			vertical: derived.vertical,
		};
		renderResults(derived.line, derived.vertical, derived.anchor);
		renderGraphState(derived.points, derived.line, derived.vertical);
		renderSteps(derived.steps);
		if (announce) {
			statusEl.textContent = derived.vertical
				? tpl(strings, 'statusVertical', {
						equation: derived.line.standard,
					})
				: tpl(strings, 'statusResult', {
						equation: derived.line.pointSlope as string,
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
		for (const el of [x1El, y1El, mEl, x3El, y3El, x4El, y4El]) {
			el.value = '';
		}
		mSlider.value = '0';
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
		setMode('point-slope');
		x1El.value = '2';
		y1El.value = '5';
		mEl.value = '3';
		syncSlider();
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	// "Try This Example" buttons on worked-example cards (anywhere on page).
	// The card carries two points on the line; this calculator loads the
	// first point as the anchor and the slope between the two points.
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
			x3El.value = a.x.toString();
			y3El.value = a.y.toString();
			x4El.value = b.x.toString();
			y4El.value = b.y.toString();
		} else {
			const slope = b.y.sub(a.y).div(b.x.sub(a.x));
			setMode('point-slope');
			x1El.value = a.x.toString();
			y1El.value = a.y.toString();
			mEl.value = slope.toString();
			syncSlider();
		}
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const { line, anchor } = lastGood;
		const lines = [
			tpl(strings, 'copyTitle'),
			tpl(strings, 'copyAnchor', { point: formatPoint(anchor) }),
			line.pointSlope
				? tpl(strings, 'copyPointSlope', { equation: line.pointSlope })
				: tpl(strings, 'copyLineNoForm', { equation: line.standard }),
			line.slope
				? tpl(strings, 'copySlope', { slope: line.slope.toString() })
				: tpl(strings, 'copySlopeUndefined'),
			line.slopeIntercept
				? tpl(strings, 'copySlopeIntercept', { form: line.slopeIntercept })
				: tpl(strings, 'copySlopeInterceptEmpty'),
			tpl(strings, 'copyStandard', { equation: line.standard }),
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

	// The slope slider adjusts m in the point-slope panel.
	mSlider.addEventListener('input', () => {
		mEl.value = mSlider.value;
		if (calculated) recompute(false);
	});

	// ---------- Live input ----------
	const liveInputs = [x1El, y1El, mEl, x3El, y3El, x4El, y4El];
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
	$('ps-zoom-in').addEventListener('click', () => graph.zoomIn());
	$('ps-zoom-out').addEventListener('click', () => graph.zoomOut());
	$('ps-graph-reset').addEventListener('click', () => graph.resetView());

	// ---------- Mobile: collapse graph + detailed results by default ----------
	if (window.matchMedia('(max-width: 900px)').matches) {
		const gd = document.getElementById('ps-graph-details') as HTMLDetailsElement | null;
		const dd = document.getElementById('ps-details-details') as HTMLDetailsElement | null;
		if (gd) gd.open = false;
		if (dd) dd.open = false;
	}

	// ---------- Init ----------
	recompute(false);
}
