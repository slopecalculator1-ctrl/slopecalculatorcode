/**
 * rateOfChangeCalculator.ts — average rate of change calculator wiring (P10).
 *
 * Two modes share one result:
 * - Two Points: the average rate between (a, f(a)) and (b, f(b)) is the
 *   slope between those points, computed in exact Fraction arithmetic.
 * - Function + Interval: the average rate [f(b) − f(a)] / (b − a) for a
 *   safely parsed function (functionParser — never eval()).
 *
 * Everything — result, secant graph, steps, copied text — is rendered
 * from the same validated view model built by buildRateViewModel().
 * The graph never joins across discontinuities: sampleFunction marks
 * gaps with y: null and the curve breaks there. The average rate is
 * always labelled as an average, never as the instantaneous rate.
 *
 * Pure, DOM-free exports (computeTwoPointRate, computeFunctionRate,
 * rateStepsTwoPoints, rateStepsFunction, buildRateViewModel) are
 * unit-tested in tests/unit/rateOfChange.test.ts; initRateOfChangeCalculator()
 * wires them to the page.
 */
import {
	Fraction,
	averageRateOfChangeFromFunction,
	formatDecimal,
	isExactDecimal,
	parseFunction,
	parseNumber,
	sampleFunction,
	slopeFromPoints,
	type ParsedFunction,
	type SamplePoint,
	type SlopeResult,
	type Step,
} from '../math/index.js';
import { createFunctionGraph, type FunctionGraphLabels } from '../graphing/functionGraph.js';
import type { CalculatorStrings } from '../../i18n/content.js';
import {
	resolveMathError,
	type SharedErrors,
} from '../../i18n/errorMessages.js';

/**
 * User-facing strings for the average rate of change calculator. `ui`
 * holds static labels; `templates` holds strings with `{placeholder}`
 * slots. `EN_STRINGS` is the English default: `compute*` / `init`
 * take `strings = EN_STRINGS` as an optional last parameter, so
 * existing callers that pass nothing get byte-identical English output.
 * Parse errors from `src/lib/math` (parseNumber, parseFunction,
 * averageRateOfChangeFromFunction) pass through English (known i18n
 * gap — shared math is owned by Phase 2A); only the endpoint wrappers
 * ('Endpoint a: {error}') are templated here.
 */
export type RateOfChangeStrings = CalculatorStrings;

export const EN_STRINGS: RateOfChangeStrings = {
	ui: {
		heading: 'Average rate of change calculator',
		modeTabsLabel: 'Calculator mode',
		functionTab: 'Function + Interval',
		twoPointsTab: 'Two Points',
		functionLabel: 'Function f(x)',
		functionHint:
			'Enter a function of x, for example x^2, 2x + 3, sin(x), or sqrt(x). Supported: + − × ÷ ^, parentheses, sin, cos, tan, sqrt, abs, log, ln, exp, pi, e.',
		aLabel: 'a (start of interval)',
		bLabel: 'b (end of interval)',
		labelA: 'a',
		labelFa: 'f(a)',
		labelB: 'b',
		labelFb: 'f(b)',
		inputFormatHint:
			'Enter a number, decimal, or fraction. The endpoints must be different, and the function must be defined at both of them.',
		twoPointsHint:
			'Enter the x-values of the two endpoints and the function values at those points. The average rate is the change in the function value divided by the change in x.',
		firstPointLegend: 'First point (a, f(a))',
		secondPointLegend: 'Second point (b, f(b))',
		calculate: 'Calculate Rate of Change',
		reset: 'Reset',
		tryExample: 'Try an Example',
		resultsHeading: 'Result',
		resultEmpty:
			'Enter a function and an interval to calculate the average rate of change.',
		resultLabel: 'Average rate of change',
		primaryNote:
			'Average rate of change over the interval — the slope of the secant line, not the instantaneous rate.',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		zoomIn: 'Zoom in',
		zoomOut: 'Zoom out',
		graphReset: 'Reset graph',
		detailsSummary: 'Detailed results',
		resFunctionLabel: 'Function',
		resFaLabel: 'f(a)',
		resFbLabel: 'f(b)',
		resDeltaXLabel: 'Change in x (Δx)',
		resDeltaYLabel: 'Change in f(x) (Δy)',
		resRateLabel: 'Average rate of change',
		resRateDecimalLabel: 'Average rate (decimal)',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty:
			'Calculation steps will appear here after you calculate the average rate of change.',
		copySuccess: 'Copied to clipboard.',
		copyFailed: 'Copy failed — select the results manually.',
		copyTitle: 'Average Rate of Change Calculator — CalculatorSlope',
		errorEmpty: 'Check the inputs above — the average rate cannot be calculated yet.',
		graphDescEmpty: 'No graph is shown yet. Enter valid values to draw the function.',
		statusReset:
			'Calculator reset. Enter values to calculate the average rate of change.',
		graphAriaLabel: 'Interactive function graph',
		graphTitle: 'Function graph',
		graphDescription:
			'Interactive graph showing the function and the secant line through the two interval endpoints. Drag an endpoint along the curve to change the interval, or use the arrow keys when a point is focused.',
		graphRateLabel: 'Average rate = {rate}',
		graphEndpointAriaDraggable:
			'Endpoint {tag} at ({x}, {y}). Use arrow keys to move it along the curve.',
		graphEndpointAriaStatic: 'Endpoint {tag} at ({x}, {y})',
		graphEmptyText: 'Enter a function and interval to draw the graph.',
	},
	templates: {
		errorEndpointsEqual: 'The interval endpoints must be different.',
		errorFunctionUndefined:
			'The function is undefined at one or both interval endpoints.',
		errorEndpointA: 'Endpoint a: {error}',
		errorEndpointB: 'Endpoint b: {error}',
		stepNumberedTitle: 'Step {n}: {title}',
		stepTitleIdentifyPoints: 'Identify the two points',
		stepIdentifyPointsDetail:
			'The interval runs from a = {a} to b = {b}, with f(a) = {fa} and f(b) = {fb}. The two points are ({a}, {fa}) and ({b}, {fb}).',
		stepTitleRateFormula: 'Write the average rate of change formula',
		rateFormula: 'Average rate of change = [f(b) − f(a)] / (b − a)',
		stepRateFormulaDetail:
			'The average rate of change is the change in the function value divided by the change in x.',
		stepTitleSubstitute: 'Substitute the values',
		stepSubstituteSub: '[f(b) − f(a)] / (b − a) = ({fb} − {fa}) / ({b} − {a}).',
		stepSubstituteDetail:
			'Replace f(a) and f(b) with the function values at the endpoints.',
		stepTitleChanges: 'Calculate the changes',
		stepChangesSub: 'Δy = f(b) − f(a) = {deltaY}; Δx = b − a = {deltaX}.',
		stepChangesDetail:
			'Δy is the change in the function value; Δx is the length of the interval.',
		stepTitleDivide: 'Divide and state the result',
		stepDivideSub: 'Average rate = Δy / Δx = {deltaY} / {deltaX} = {rate}.',
		stepDivideDetail:
			'This is the average rate of change over the interval — the slope of the secant line — not the instantaneous rate of change at a single point.',
		stepDivideResult: 'Average rate of change = {rate}.',
		stepTitleIdentifyFunction: 'Identify the function and the interval',
		stepIdentifyFunctionDetail:
			'The function is f(x) = {fn}, and the interval is [{a}, {b}].',
		stepTitleEvaluate: 'Evaluate the function at the endpoints',
		stepEvaluateSub: 'f({a}) = {fa}; f({b}) = {fb}.',
		stepEvaluateDetail:
			'Both endpoints must be inside the domain of the function; otherwise the average rate cannot be calculated.',
		stepSubstituteFunctionDetail:
			'Replace f(a) and f(b) with the values found in Step 2.',
		primaryDecimal: 'Decimal approximation: {value}',
		graphDescFunction:
			'Graph of f(x) = {fn} with the secant line through ({ax}, {ay}) and ({bx}, {by}). The average rate of change is {rate}.',
		graphDescTwoPoints:
			'Graph of the points ({ax}, {ay}) and ({bx}, {by}) with the secant line between them. The average rate of change is {rate}.',
		resFunction: 'f(x) = {fn}',
		resFa: 'f({a}) = {fa}',
		resFb: 'f({b}) = {fb}',
		statusRate: 'Average rate of change is {rate}.',
		copyFunction: 'Function: f(x) = {fn}',
		copyModeTwoPoints: 'Mode: Two Points',
		copyInterval: 'Interval: [{a}, {b}]',
		copyValues: 'f(a) = {fa}, f(b) = {fb}',
		copyDeltas: 'Δx = {dx}, Δy = {dy}',
		copyRate: 'Average rate of change: {rate}',
	},
};

function tpl(
	strings: RateOfChangeStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const template = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(template, vars);
}

/** Fill `{placeholder}` slots in a template string. Exported for components. */
export function fillTemplate(
	template: string,
	vars: Record<string, string> = {},
): string {
	return template.replace(/\{(\w+)\}/g, (_: string, k: string) => vars[k] ?? `{${k}}`);
}

function ui(strings: RateOfChangeStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

function graphLabels(strings: RateOfChangeStrings): FunctionGraphLabels {
	return {
		ariaLabel: ui(strings, 'graphAriaLabel'),
		title: ui(strings, 'graphTitle'),
		description: ui(strings, 'graphDescription'),
		rateLabel: ui(strings, 'graphRateLabel'),
		endpointAriaDraggable: ui(strings, 'graphEndpointAriaDraggable'),
		endpointAriaStatic: ui(strings, 'graphEndpointAriaStatic'),
		emptyText: ui(strings, 'graphEmptyText'),
	};
}

export type RateMode = 'two-points' | 'function';

export interface RateFunctionInputs {
	fn: string;
	a: string;
	b: string;
}

export interface RateTwoPointInputs {
	x1: string;
	y1: string;
	x2: string;
	y2: string;
}

export type RateViewModel =
	| {
			ok: false;
			status: 'empty' | 'invalid';
			message: string;
			samples: SamplePoint[] | null;
			endpoints: [{ x: number; y: number }, { x: number; y: number }] | null;
	  }
	| {
			ok: true;
			mode: RateMode;
			/** Average rate (floating-point; exact for two-points mode). */
			rate: number;
			/** Exact fraction when the mode supports it, else null. */
			exact: Fraction | null;
			fa: number;
			fb: number;
			a: number;
			b: number;
			deltaX: number;
			deltaY: number;
			fnSource: string | null;
			samples: SamplePoint[] | null;
			endpoints: [{ x: number; y: number }, { x: number; y: number }];
			steps: Step[];
	  };

export const EXAMPLE_FUNCTION: RateFunctionInputs = {
	fn: 'x^2',
	a: '1',
	b: '3',
};

export const EXAMPLE_LINEAR: RateFunctionInputs = {
	fn: '2x+3',
	a: '0',
	b: '4',
};

export const EXAMPLE_TWO_POINTS: RateTwoPointInputs = {
	x1: '0',
	y1: '3',
	x2: '4',
	y2: '11',
};

/** Format a float for display, with ≈ when it is a rounded value. */
export function formatRateValue(n: number): string {
	if (!Number.isFinite(n)) return '—';
	const exact = isExactDecimal(n, 6);
	const text = formatDecimal(n, 6);
	return exact ? text : `≈ ${text}`;
}

function fmt(n: number): string {
	return formatDecimal(n, 6);
}

/**
 * Average rate between two points (a, f(a)) and (b, f(b)), in exact
 * Fraction arithmetic. The endpoints must be different.
 */
export function computeTwoPointRate(
	a: Fraction,
	fa: Fraction,
	b: Fraction,
	fb: Fraction,
	strings: RateOfChangeStrings = EN_STRINGS,
):
	| { ok: true; result: SlopeResult }
	| { ok: false; message: string } {
	if (a.equals(b)) {
		return {
			ok: false,
			message: tpl(strings, 'errorEndpointsEqual'),
		};
	}
	return {
		ok: true,
		result: slopeFromPoints({ x: a, y: fa }, { x: b, y: fb }),
	};
}

/**
 * Average rate of f over [a, b] using the safe function parser.
 * Fails when the endpoints are equal, the function does not parse,
 * or f is undefined at either endpoint.
 */
export function computeFunctionRate(
	expr: string,
	a: number,
	b: number,
	strings: RateOfChangeStrings = EN_STRINGS,
	/** Shared-errors catalogue for this locale. Defaults to {} — with
	 *  no catalogue every math error renders its own English message
	 *  (resolveMathError falls back to it). */
	errors: SharedErrors = {},
):
	| { ok: true; value: number; fa: number; fb: number; fn: ParsedFunction }
	| { ok: false; message: string } {
	const parsed = parseFunction(expr);
	if (!parsed.ok) return { ok: false, message: resolveMathError(errors, parsed.error) };
	const result = averageRateOfChangeFromFunction(expr, a, b);
	if (!result.ok) return { ok: false, message: resolveMathError(errors, result.error) };
	const fa = parsed.fn.evaluate(a);
	const fb = parsed.fn.evaluate(b);
	if (fa === null || fb === null) {
		return {
			ok: false,
			message: tpl(strings, 'errorFunctionUndefined'),
		};
	}
	return { ok: true, value: result.value, fa, fb, fn: parsed.fn };
}

/** Worked steps for the two-points mode. */
export function rateStepsTwoPoints(
	a: Fraction,
	fa: Fraction,
	b: Fraction,
	fb: Fraction,
	result: SlopeResult,
	strings: RateOfChangeStrings = EN_STRINGS,
): Step[] {
	const raw: Step[] = [];
	const rate = result.slope as Fraction;
	raw.push({
		title: tpl(strings, 'stepTitleIdentifyPoints'),
		detail: tpl(strings, 'stepIdentifyPointsDetail', {
			a: a.toString(),
			b: b.toString(),
			fa: fa.toString(),
			fb: fb.toString(),
		}),
	});
	raw.push({
		title: tpl(strings, 'stepTitleRateFormula'),
		formula: tpl(strings, 'rateFormula'),
		detail: tpl(strings, 'stepRateFormulaDetail'),
	});
	raw.push({
		title: tpl(strings, 'stepTitleSubstitute'),
		substitution: tpl(strings, 'stepSubstituteSub', {
			fb: fb.toString(),
			fa: fa.toString(),
			b: b.toString(),
			a: a.toString(),
		}),
		detail: tpl(strings, 'stepSubstituteDetail'),
	});
	raw.push({
		title: tpl(strings, 'stepTitleChanges'),
		substitution: tpl(strings, 'stepChangesSub', {
			deltaY: result.rise.toString(),
			deltaX: result.run.toString(),
		}),
		detail: tpl(strings, 'stepChangesDetail'),
	});
	raw.push({
		title: tpl(strings, 'stepTitleDivide'),
		substitution: tpl(strings, 'stepDivideSub', {
			deltaY: result.rise.toString(),
			deltaX: result.run.toString(),
			rate: rate.toString(),
		}),
		detail: tpl(strings, 'stepDivideDetail'),
		result: tpl(strings, 'stepDivideResult', { rate: rate.toString() }),
	});
	return raw.map((step, i) => ({
		...step,
		title: tpl(strings, 'stepNumberedTitle', {
			n: String(i + 1),
			title: step.title,
		}),
	}));
}

/** Worked steps for the function + interval mode. */
export function rateStepsFunction(
	expr: string,
	a: Fraction,
	b: Fraction,
	fa: number,
	fb: number,
	value: number,
	strings: RateOfChangeStrings = EN_STRINGS,
): Step[] {
	const raw: Step[] = [];
	raw.push({
		title: tpl(strings, 'stepTitleIdentifyFunction'),
		detail: tpl(strings, 'stepIdentifyFunctionDetail', {
			fn: expr,
			a: a.toString(),
			b: b.toString(),
		}),
	});
	raw.push({
		title: tpl(strings, 'stepTitleEvaluate'),
		substitution: tpl(strings, 'stepEvaluateSub', {
			a: a.toString(),
			fa: fmt(fa),
			b: b.toString(),
			fb: fmt(fb),
		}),
		detail: tpl(strings, 'stepEvaluateDetail'),
	});
	raw.push({
		title: tpl(strings, 'stepTitleRateFormula'),
		formula: tpl(strings, 'rateFormula'),
		detail: tpl(strings, 'stepRateFormulaDetail'),
	});
	raw.push({
		title: tpl(strings, 'stepTitleSubstitute'),
		substitution: tpl(strings, 'stepSubstituteSub', {
			fb: fmt(fb),
			fa: fmt(fa),
			b: b.toString(),
			a: a.toString(),
		}),
		detail: tpl(strings, 'stepSubstituteFunctionDetail'),
	});
	const deltaY = fb - fa;
	const deltaX = b.toNumber() - a.toNumber();
	raw.push({
		title: tpl(strings, 'stepTitleChanges'),
		substitution: tpl(strings, 'stepChangesSub', {
			deltaY: fmt(deltaY),
			deltaX: fmt(deltaX),
		}),
		detail: tpl(strings, 'stepChangesDetail'),
	});
	raw.push({
		title: tpl(strings, 'stepTitleDivide'),
		substitution: tpl(strings, 'stepDivideSub', {
			deltaY: fmt(deltaY),
			deltaX: fmt(deltaX),
			rate: formatRateValue(value),
		}),
		detail: tpl(strings, 'stepDivideDetail'),
		result: tpl(strings, 'stepDivideResult', { rate: formatRateValue(value) }),
	});
	return raw.map((step, i) => ({
		...step,
		title: tpl(strings, 'stepNumberedTitle', {
			n: String(i + 1),
			title: step.title,
		}),
	}));
}

/** Build the full view model for the current mode + inputs. */
export function buildRateViewModel(
	mode: RateMode,
	twoPoints: RateTwoPointInputs,
	fnInputs: RateFunctionInputs,
	strings: RateOfChangeStrings = EN_STRINGS,
	/** Shared-errors catalogue for this locale (see computeFunctionRate). */
	errors: SharedErrors = {},
): RateViewModel {
	if (mode === 'two-points') {
		const x1 = parseNumber(twoPoints.x1);
		if (!x1.ok) return fail(resolveMathError(errors, x1.error));
		const y1 = parseNumber(twoPoints.y1);
		if (!y1.ok) return fail(resolveMathError(errors, y1.error));
		const x2 = parseNumber(twoPoints.x2);
		if (!x2.ok) return fail(resolveMathError(errors, x2.error));
		const y2 = parseNumber(twoPoints.y2);
		if (!y2.ok) return fail(resolveMathError(errors, y2.error));
		const computed = computeTwoPointRate(x1.value, y1.value, x2.value, y2.value, strings);
		if (!computed.ok) return fail(computed.message);
		const result = computed.result;
		const rate = (result.slope as Fraction).toNumber();
		return {
			ok: true,
			mode,
			rate,
			exact: result.slope,
			fa: y1.value.toNumber(),
			fb: y2.value.toNumber(),
			a: x1.value.toNumber(),
			b: x2.value.toNumber(),
			deltaX: result.run.toNumber(),
			deltaY: result.rise.toNumber(),
			fnSource: null,
			samples: null,
			endpoints: [
				{ x: x1.value.toNumber(), y: y1.value.toNumber() },
				{ x: x2.value.toNumber(), y: y2.value.toNumber() },
			],
			steps: rateStepsTwoPoints(x1.value, y1.value, x2.value, y2.value, result, strings),
		};
	}

	// Function + interval mode.
	const aParsed = parseNumber(fnInputs.a);
	if (!aParsed.ok)
		return fail(tpl(strings, 'errorEndpointA', { error: resolveMathError(errors, aParsed.error) }));
	const bParsed = parseNumber(fnInputs.b);
	if (!bParsed.ok)
		return fail(tpl(strings, 'errorEndpointB', { error: resolveMathError(errors, bParsed.error) }));
	const a = aParsed.value.toNumber();
	const b = bParsed.value.toNumber();
	const computed = computeFunctionRate(fnInputs.fn, a, b, strings, errors);
	if (!computed.ok) return fail(computed.message);
	const { value, fa, fb, fn } = computed;
	const lo = Math.min(a, b);
	const hi = Math.max(a, b);
	const pad = Math.max(1, (hi - lo) / 2);
	const samples = sampleFunction(fn, lo - pad, hi + pad, 241);
	return {
		ok: true,
		mode,
		rate: value,
		exact: null,
		fa,
		fb,
		a,
		b,
		deltaX: b - a,
		deltaY: fb - fa,
		fnSource: fn.source,
		samples,
		endpoints: [
			{ x: a, y: fa },
			{ x: b, y: fb },
		],
		steps: rateStepsFunction(fn.source, aParsed.value, bParsed.value, fa, fb, value, strings),
	};

	function fail(
		message: string,
	): Extract<RateViewModel, { ok: false }> {
		return { ok: false, status: 'invalid', message, samples: null, endpoints: null };
	}
}

// ---------------------------------------------------------------------------
// DOM wiring
// ---------------------------------------------------------------------------

export function initRateOfChangeCalculator(
	root: HTMLElement | null,
	strings: RateOfChangeStrings = EN_STRINGS,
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

	const x1El = $<HTMLInputElement>('rc-x1');
	const y1El = $<HTMLInputElement>('rc-y1');
	const x2El = $<HTMLInputElement>('rc-x2');
	const y2El = $<HTMLInputElement>('rc-y2');
	const fnEl = $<HTMLInputElement>('rc-fn');
	const aEl = $<HTMLInputElement>('rc-a');
	const bEl = $<HTMLInputElement>('rc-b');
	const calcBtn = $<HTMLButtonElement>('calculate-btn');
	const resetBtn = $<HTMLButtonElement>('reset-btn');
	const tryBtn = $<HTMLButtonElement>('try-example-btn');
	const errorEl = $('calc-error');
	const statusEl = $('result-status');
	const emptyEl = $('result-empty');
	const contentEl = $('result-content');
	const primaryEl = $('primary-slope');
	const primaryDecimalEl = $('primary-decimal');
	const primaryNoteEl = $('primary-note');
	const copyBtn = $<HTMLButtonElement>('copy-btn');
	const copyFeedback = $('copy-feedback');
	const graphContainer = $('graph-container');
	const graphDesc = $('rc-graph-desc');
	const stepsList = $('steps-list');
	const stepsEmpty = $('steps-empty');

	// ---------- State ----------
	let mode: RateMode = 'function';
	let calculated = true; // initial example is calculated on load
	let lastGood: Extract<RateViewModel, { ok: true }> | null = null;

	const graph = createFunctionGraph(
		graphContainer,
		{
			onEndpointChange: (index, x) => {
				const snapped = String(Math.round(x * 10) / 10);
				if (mode === 'function') {
					const parsed = parseFunction(fnEl.value);
					if (!parsed.ok) return;
					if (parsed.fn.evaluate(x) === null) return; // f undefined here: do not move
					if (index === 0) aEl.value = snapped;
					else bEl.value = snapped;
				} else {
					if (index === 0) x1El.value = snapped;
					else x2El.value = snapped;
				}
				if (calculated) recompute(false);
			},
		},
		graphLabels(strings),
	);

	// ---------- Mode handling ----------
	function setMode(next: RateMode, focusTab = false): void {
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
		tab.addEventListener('click', () => setMode(tab.dataset.modeTab as RateMode));
		tab.addEventListener('keydown', (ev) => {
			let next: number | null = null;
			if (ev.key === 'ArrowRight') next = (i + 1) % tabs.length;
			else if (ev.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
			else if (ev.key === 'Home') next = 0;
			else if (ev.key === 'End') next = tabs.length - 1;
			if (next !== null) {
				ev.preventDefault();
				setMode(tabs[next].dataset.modeTab as RateMode, true);
			}
		});
	});

	function readInputs(): {
		twoPoints: RateTwoPointInputs;
		fnInputs: RateFunctionInputs;
	} {
		return {
			twoPoints: {
				x1: x1El.value,
				y1: y1El.value,
				x2: x2El.value,
				y2: y2El.value,
			},
			fnInputs: { fn: fnEl.value, a: aEl.value, b: bEl.value },
		};
	}

	// ---------- Rendering ----------
	function showError(message: string): void {
		errorEl.textContent = message;
		errorEl.hidden = false;
		contentEl.hidden = true;
		emptyEl.hidden = false;
		emptyEl.textContent = ui(strings, 'errorEmpty');
		stepsEmpty.hidden = false;
		stepsList.innerHTML = '';
		stepsList.hidden = true;
		graph.render({
			samples: null,
			endpoints: null,
			rateLabel: null,
			draggable: false,
		});
		graphDesc.textContent = ui(strings, 'graphDescEmpty');
		lastGood = null;
	}

	function clearError(): void {
		errorEl.textContent = '';
		errorEl.hidden = true;
	}

	function renderResults(model: Extract<RateViewModel, { ok: true }>): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		primaryEl.textContent =
			model.exact !== null ? model.exact.toString() : formatRateValue(model.rate);
		const rounded = model.exact === null && !isExactDecimal(model.rate, 6);
		primaryDecimalEl.hidden = !rounded;
		if (rounded) {
			primaryDecimalEl.textContent = tpl(strings, 'primaryDecimal', {
				value: formatRateValue(model.rate),
			});
		}
		primaryNoteEl.textContent = ui(strings, 'primaryNote');

		const set = (id: string, value: string) => {
			const el = rootEl.querySelector(`#${id}`);
			if (el) el.textContent = value;
		};
		set(
			'res-function',
			model.fnSource ? tpl(strings, 'resFunction', { fn: model.fnSource }) : '—',
		);
		set('res-fa', tpl(strings, 'resFa', { a: fmt(model.a), fa: fmt(model.fa) }));
		set('res-fb', tpl(strings, 'resFb', { b: fmt(model.b), fb: fmt(model.fb) }));
		set('res-delta-x', fmt(model.deltaX));
		set('res-delta-y', fmt(model.deltaY));
		set(
			'res-rate',
			model.exact !== null ? model.exact.toString() : formatRateValue(model.rate),
		);
		set('res-rate-decimal', fmt(model.rate));

		const [pA, pB] = model.endpoints;
		graphDesc.textContent =
			model.mode === 'function'
				? tpl(strings, 'graphDescFunction', {
						fn: model.fnSource ?? '',
						ax: fmt(pA.x),
						ay: fmt(pA.y),
						bx: fmt(pB.x),
						by: fmt(pB.y),
						rate: formatRateValue(model.rate),
					})
				: tpl(strings, 'graphDescTwoPoints', {
						ax: fmt(pA.x),
						ay: fmt(pA.y),
						bx: fmt(pB.x),
						by: fmt(pB.y),
						rate: formatRateValue(model.rate),
					});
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
		const { twoPoints, fnInputs } = readInputs();
		const model = buildRateViewModel(mode, twoPoints, fnInputs, strings, errors);
		if (!model.ok) {
			showError(model.message);
			return;
		}
		lastGood = model;
		renderResults(model);
		graph.render({
			samples: model.samples,
			endpoints: model.endpoints,
			rateLabel:
				model.exact !== null ? model.exact.toString() : formatRateValue(model.rate),
			draggable: true,
		});
		renderSteps(model.steps);
		if (announce) {
			statusEl.textContent = tpl(strings, 'statusRate', {
				rate:
					model.exact !== null
						? model.exact.toString()
						: formatRateValue(model.rate),
			});
		}
	}

	// ---------- Actions ----------
	calcBtn.addEventListener('click', () => {
		calculated = true;
		recompute(true);
	});

	resetBtn.addEventListener('click', () => {
		calculated = false;
		lastGood = null;
		x1El.value = '';
		y1El.value = '';
		x2El.value = '';
		y2El.value = '';
		fnEl.value = '';
		aEl.value = '';
		bEl.value = '';
		clearError();
		contentEl.hidden = true;
		emptyEl.hidden = false;
		emptyEl.textContent = ui(strings, 'resultEmpty');
		stepsEmpty.hidden = false;
		stepsList.innerHTML = '';
		stepsList.hidden = true;
		statusEl.textContent = ui(strings, 'statusReset');
		graph.render({ samples: null, endpoints: null, rateLabel: null, draggable: false });
		graphDesc.textContent = ui(strings, 'graphDescEmpty');
	});

	function loadFunctionExample(example: RateFunctionInputs): void {
		setMode('function');
		fnEl.value = example.fn;
		aEl.value = example.a;
		bEl.value = example.b;
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	function loadTwoPointExample(example: RateTwoPointInputs): void {
		setMode('two-points');
		x1El.value = example.x1;
		y1El.value = example.y1;
		x2El.value = example.x2;
		y2El.value = example.y2;
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	tryBtn.addEventListener('click', () => {
		loadFunctionExample(EXAMPLE_FUNCTION);
	});

	// "Try This Example" buttons on worked-example cards (anywhere on page).
	document.addEventListener('click', (ev) => {
		const btn = (ev.target as HTMLElement).closest('[data-rate-example]');
		if (!btn) return;
		const kind = (btn as HTMLElement).dataset.rateExample;
		if (kind === 'linear') loadFunctionExample(EXAMPLE_LINEAR);
		else if (kind === 'two-points') loadTwoPointExample(EXAMPLE_TWO_POINTS);
		else loadFunctionExample(EXAMPLE_FUNCTION);
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const lines = [
			ui(strings, 'copyTitle'),
			lastGood.fnSource
				? tpl(strings, 'copyFunction', { fn: lastGood.fnSource })
				: tpl(strings, 'copyModeTwoPoints'),
			tpl(strings, 'copyInterval', { a: fmt(lastGood.a), b: fmt(lastGood.b) }),
			tpl(strings, 'copyValues', { fa: fmt(lastGood.fa), fb: fmt(lastGood.fb) }),
			tpl(strings, 'copyDeltas', {
				dx: fmt(lastGood.deltaX),
				dy: fmt(lastGood.deltaY),
			}),
			tpl(strings, 'copyRate', {
				rate:
					lastGood.exact !== null
						? lastGood.exact.toString()
						: formatRateValue(lastGood.rate),
			}),
		];
		const text = lines.join('\n');
		try {
			await navigator.clipboard.writeText(text);
			copyFeedback.textContent = ui(strings, 'copySuccess');
		} catch {
			const ta = document.createElement('textarea');
			ta.value = text;
			document.body.appendChild(ta);
			ta.select();
			try {
				document.execCommand('copy');
				copyFeedback.textContent = ui(strings, 'copySuccess');
			} catch {
				copyFeedback.textContent = ui(strings, 'copyFailed');
			}
			ta.remove();
		}
	});

	// ---------- Live input ----------
	const liveInputs = [x1El, y1El, x2El, y2El, fnEl, aEl, bEl];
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
	$('zoom-in').addEventListener('click', () => graph.zoomIn());
	$('zoom-out').addEventListener('click', () => graph.zoomOut());
	$('graph-reset').addEventListener('click', () => graph.resetView());

	// ---------- Mobile: collapse graph + detailed results by default ----------
	if (window.matchMedia('(max-width: 900px)').matches) {
		const gd = document.getElementById('graph-details') as HTMLDetailsElement | null;
		const dd = document.getElementById('details-details') as HTMLDetailsElement | null;
		if (gd) gd.open = false;
		if (dd) dd.open = false;
	}

	// ---------- Init ----------
	recompute(false);
}
