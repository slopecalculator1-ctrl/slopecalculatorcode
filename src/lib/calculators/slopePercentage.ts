/**
 * slopePercentage.ts — Slope Percentage calculator (P03).
 * Pure computation + DOM wiring. The math engine (src/lib/math) is the
 * only place calculations happen; results, graph, steps and copied text
 * are all rendered from the same validated computation.
 *
 * Modes: Rise+Run→%, Decimal→%, Fractional→%, %→Decimal.
 * Formulas: % = (Rise / Run) × 100; % = m × 100; decimal = % / 100.
 * A slope percentage is not an angle in degrees, and it can exceed 100%.
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STRINGS below ({ui} = static labels, {templates} = strings with
 * {placeholders} filled from structured data). compute*() and
 * initSlopePercentageCalculator() take `strings = EN_STRINGS` as an
 * optional last parameter; callers that pass nothing get byte-identical
 * English output. A translated strings object comes from the page's
 * en.json `calculator` key (same shape) — see src/i18n/README.md.
 * Parse errors from src/lib/math (invalid input text) pass through
 * untranslated: they are shared across calculators and localising
 * them is a later cross-calculator job.
 */
import {
	Fraction,
	parseNumber,
	slopeToPercent,
	percentToSlope,
	formatPercent,
	type Step,
} from '../math/index.js';
import {
	createPercentGraph,
	type TriangleEndpoint,
	type PercentGraphLabels,
} from '../graphing/percentGraph.js';
import type { CalculatorStrings } from '../../i18n/content.js';
import {
	resolveMathError,
	type SharedErrors,
} from '../../i18n/errorMessages.js';

export type PercentMode =
	| 'rise-run'
	| 'decimal'
	| 'fractional'
	| 'percent-to-decimal';

export interface PercentComputation {
	mode: PercentMode;
	/** Percent value as a fraction: 25 means 25%. */
	percent: Fraction;
	/** Slope as a decimal fraction. */
	slope: Fraction;
	/** Rise and run (rise-run mode only). */
	rise: Fraction | null;
	run: Fraction | null;
	steps: Step[];
}

export type PercentOutcome =
	| { ok: true; result: PercentComputation }
	| { ok: false; message: string };

/** Strings type for this calculator: the shared CalculatorStrings shape. */
export type PercentStrings = CalculatorStrings;

/**
 * All user-facing strings this calculator produces, in English.
 * `ui` = static labels (no placeholders). `templates` = strings with
 * {placeholders}, filled from structured data at render time.
 * Placeholder names (rise, run, slope, percent, percentDisplay,
 * decimal) must never be renamed by translators — the code fills
 * them by name. This object is pasted verbatim into
 * src/i18n/pages/slope-percentage-calculator/en.json (`calculator`
 * key) via `node --experimental-strip-types
 * scripts/dump-calc-strings.mjs slopePercentage`; never hand-copy it.
 */
export const EN_STRINGS: PercentStrings = {
	ui: {
		calculatorHeading: 'Slope percentage calculator',
		modeLabel: 'Calculator mode',
		modeRiseRun: 'Rise & Run',
		modeDecimal: 'Decimal Slope',
		modeFractional: 'Fraction Slope',
		modePercentToDecimal: 'Percent to Decimal',
		riseLabel: 'Rise (vertical change)',
		runLabel: 'Run (horizontal change)',
		decimalLabel: 'Slope (decimal)',
		numeratorLabel: 'Numerator',
		denominatorLabel: 'Denominator',
		percentLabel: 'Slope percentage',
		inputHintRiseRun: 'Enter a number, decimal, or fraction. Use the same unit for rise and run.',
		inputHintDecimal: 'Enter the slope as a decimal, for example 0.5 or -0.4.',
		inputHintFractional: 'Enter the slope as a fraction, for example 3 over 2.',
		inputHintPercent: 'Enter the slope percentage as a number, for example 25 for 25%.',
		calculateButton: 'Calculate Percentage',
		resetButton: 'Reset',
		tryExampleButton: 'Try an Example',
		resultsHeading: 'Result',
		resultLabel: 'Slope percentage',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		detailsSummary: 'Detailed results',
		detailSlopeExact: 'Slope (exact fraction)',
		detailSlopeDecimal: 'Slope (decimal)',
		detailSlopePercent: 'Slope percentage',
		detailRise: 'Rise',
		detailRun: 'Run',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you calculate the slope percentage.',
		resultEmptyInitial: 'Enter the rise and the run to calculate the slope percentage.',
		graphTitle: 'Slope percentage triangle',
		graphDescription: 'Interactive slope triangle. Drag the endpoint to change the rise and run; the slope percentage updates with it.',
		graphOriginLabel: 'O (0, 0)',
		graphEmptyText: 'Enter values to draw the slope triangle.',
	},
	templates: {
		errorRunZero: 'The slope is undefined because the horizontal change is zero.',
		errorDenominatorZero: 'The denominator of a fraction cannot be zero.',
		errorEmpty: 'Check the inputs above — the slope percentage cannot be calculated yet.',
		graphDescEmpty: 'No triangle is shown yet. Enter valid values to draw the slope triangle.',
		primarySubDecimal: 'Decimal slope: {slope} ({decimal})',
		primarySubPercentToDecimal: 'Decimal slope: {slope}',
		noteNegative: 'Negative slope percentage — the line falls from left to right.',
		noteZero: 'Zero slope percentage — the line is horizontal.',
		notePositive: 'Positive slope percentage — the line rises from left to right.',
		graphDescRiseRun: 'Slope triangle with rise {rise} and run {run}. The slope percentage is {percent}.',
		graphDescSlope: 'Slope triangle for a slope of {slope}, drawn with run 1 and rise {slope}. The slope percentage is {percent}.',
		graphRunLabel: 'Run: {run}',
		graphRiseLabel: 'Rise: {rise}',
		graphEndpointAriaDraggable: 'Triangle endpoint at run {run}, rise {rise}. Use arrow keys to move it.',
		graphEndpointAriaStatic: 'Triangle endpoint at run {run}, rise {rise}',
		graphEndpointValueText: 'run {run}, rise {rise}',
		statusResult: 'Slope percentage is {percent}.',
		statusReset: 'Calculator reset. Enter values to calculate the slope percentage.',
		copyTitle: 'Slope Percentage Calculator — CalculatorSlope',
		copyPercent: 'Slope percentage: {percent}',
		copySlope: 'Slope: {slope} (exact), decimal {decimal}',
		copyRiseRun: 'Rise: {rise}, Run: {run}',
		copyRiseRunEmpty: 'Rise/Run: —',
		copySuccess: 'Copied to clipboard.',
		copyFailed: 'Copy failed — select the results manually.',
		stepRiseRun1Title: 'Step 1: Identify the rise and the run',
		stepRiseRun1Detail: 'The rise is {rise} and the run is {run}. Both must use the same unit of length.',
		stepRiseRun1Result: 'Rise = {rise}, Run = {run}',
		stepRiseRun2Title: 'Step 2: Write the slope percentage formula',
		stepRiseRun2Formula: 'Slope % = (Rise / Run) × 100',
		stepRiseRun2Detail: 'The slope percentage is the slope (rise divided by run) multiplied by 100.',
		stepRiseRun3Title: 'Step 3: Substitute the values',
		stepRiseRun3Substitution: 'Slope % = ({rise} / {run}) × 100',
		stepRiseRun3Detail: 'Replace Rise with {rise} and Run with {run}.',
		stepRiseRun4Title: 'Step 4: Divide the rise by the run',
		stepRiseRun4Detail: 'The slope is {rise} / {run} = {slope}.',
		stepRiseRun4Result: 'Slope = {slope}',
		stepRiseRun5Title: 'Step 5: Multiply by 100 and state the result',
		stepRiseRun5Detail: '{slope} × 100 = {percent}, so the slope percentage is {percentDisplay}.',
		stepRiseRun5Result: 'Slope % = {percentDisplay}',
		stepSlope1Title: 'Step 1: Identify the slope',
		stepSlope1Detail: 'The slope is {slope}.',
		stepSlope1Result: 'Slope = {slope}',
		stepSlope2Title: 'Step 2: Write the slope percentage formula',
		stepSlope2Formula: 'Slope % = m × 100',
		stepSlope2Detail: 'The slope percentage is the slope multiplied by 100.',
		stepSlope3Title: 'Step 3: Substitute and state the result',
		stepSlope3Substitution: 'Slope % = {slope} × 100',
		stepSlope3Detail: '{slope} × 100 = {percent}, so the slope percentage is {percentDisplay}.',
		stepSlope3Result: 'Slope % = {percentDisplay}',
		stepPercent1Title: 'Step 1: Identify the slope percentage',
		stepPercent1Detail: 'The slope percentage is {percentDisplay}.',
		stepPercent1Result: 'Slope % = {percentDisplay}',
		stepPercent2Title: 'Step 2: Write the conversion formula',
		stepPercent2Formula: 'Slope (decimal) = Slope % / 100',
		stepPercent2Detail: 'To convert a percentage back to a decimal slope, divide by 100.',
		stepPercent2Result: 'Slope = Slope % / 100',
		stepPercent3Title: 'Step 3: Substitute and state the result',
		stepPercent3Substitution: 'Slope = {percent} / 100',
		stepPercent3Detail: '{percent} / 100 = {slope}, so the decimal slope is {slope}.',
		stepPercent3Result: 'Slope = {slope}',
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
	strings: PercentStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const raw = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(raw, vars);
}

/** Look a static UI label up in `strings` (EN fallback as above). */
function ui(strings: PercentStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

/** Unicode minus sign (U+2212), used in every rendered string. */
const MINUS = '−';

function display(f: Fraction): string {
	return f.toString().replace('-', MINUS);
}

/** "25%" or "≈ 33.33%" when the percent is not exact at two decimals. */
export function formatPercentDisplay(percent: Fraction): string {
	const value = percent.toNumber();
	const rounded = Math.round(value * 100) / 100;
	const exact = Math.abs(value - rounded) < 1e-9;
	const text = formatPercent(value).replace('-', MINUS);
	return exact ? text : `≈ ${text}`;
}

export function computePercentFromRiseRun(
	rise: Fraction,
	run: Fraction,
	strings: PercentStrings = EN_STRINGS,
): PercentOutcome {
	if (run.isZero()) {
		return {
			ok: false,
			message: tpl(strings, 'errorRunZero'),
		};
	}
	const slope = rise.div(run);
	const percent = slopeToPercent(slope);
	const v = {
		rise: display(rise),
		run: display(run),
		slope: display(slope),
		percent: display(percent),
		percentDisplay: formatPercentDisplay(percent),
	};
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepRiseRun1Title', v),
			detail: tpl(strings, 'stepRiseRun1Detail', v),
			result: tpl(strings, 'stepRiseRun1Result', v),
		},
		{
			title: tpl(strings, 'stepRiseRun2Title', v),
			formula: tpl(strings, 'stepRiseRun2Formula', v),
			detail: tpl(strings, 'stepRiseRun2Detail', v),
			result: tpl(strings, 'stepRiseRun2Formula', v),
		},
		{
			title: tpl(strings, 'stepRiseRun3Title', v),
			substitution: tpl(strings, 'stepRiseRun3Substitution', v),
			detail: tpl(strings, 'stepRiseRun3Detail', v),
			result: tpl(strings, 'stepRiseRun3Substitution', v),
		},
		{
			title: tpl(strings, 'stepRiseRun4Title', v),
			detail: tpl(strings, 'stepRiseRun4Detail', v),
			result: tpl(strings, 'stepRiseRun4Result', v),
		},
		{
			title: tpl(strings, 'stepRiseRun5Title', v),
			detail: tpl(strings, 'stepRiseRun5Detail', v),
			result: tpl(strings, 'stepRiseRun5Result', v),
		},
	];
	return {
		ok: true,
		result: { mode: 'rise-run', percent, slope, rise, run, steps },
	};
}

export function computePercentFromSlope(
	m: Fraction,
	mode: 'decimal' | 'fractional',
	strings: PercentStrings = EN_STRINGS,
): PercentOutcome {
	const percent = slopeToPercent(m);
	const v = {
		slope: display(m),
		percent: display(percent),
		percentDisplay: formatPercentDisplay(percent),
	};
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepSlope1Title', v),
			detail: tpl(strings, 'stepSlope1Detail', v),
			result: tpl(strings, 'stepSlope1Result', v),
		},
		{
			title: tpl(strings, 'stepSlope2Title', v),
			formula: tpl(strings, 'stepSlope2Formula', v),
			detail: tpl(strings, 'stepSlope2Detail', v),
			result: tpl(strings, 'stepSlope2Formula', v),
		},
		{
			title: tpl(strings, 'stepSlope3Title', v),
			substitution: tpl(strings, 'stepSlope3Substitution', v),
			detail: tpl(strings, 'stepSlope3Detail', v),
			result: tpl(strings, 'stepSlope3Result', v),
		},
	];
	return {
		ok: true,
		result: { mode, percent, slope: m, rise: null, run: null, steps },
	};
}

export function computeDecimalFromPercent(
	p: Fraction,
	strings: PercentStrings = EN_STRINGS,
): PercentOutcome {
	const slope = percentToSlope(p);
	const v = {
		slope: display(slope),
		percent: display(p),
		percentDisplay: formatPercentDisplay(p),
	};
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepPercent1Title', v),
			detail: tpl(strings, 'stepPercent1Detail', v),
			result: tpl(strings, 'stepPercent1Result', v),
		},
		{
			title: tpl(strings, 'stepPercent2Title', v),
			formula: tpl(strings, 'stepPercent2Formula', v),
			detail: tpl(strings, 'stepPercent2Detail', v),
			result: tpl(strings, 'stepPercent2Result', v),
		},
		{
			title: tpl(strings, 'stepPercent3Title', v),
			substitution: tpl(strings, 'stepPercent3Substitution', v),
			detail: tpl(strings, 'stepPercent3Detail', v),
			result: tpl(strings, 'stepPercent3Result', v),
		},
	];
	return {
		ok: true,
		result: {
			mode: 'percent-to-decimal',
			percent: p,
			slope,
			rise: null,
			run: null,
			steps,
		},
	};
}

// ---------- DOM wiring ----------

function fmtDecimal(n: number): string {
	const r = Math.round(n * 1000000) / 1000000;
	return Object.is(r, -0) ? '0' : String(r).replace('-', MINUS);
}

export function initSlopePercentageCalculator(
	root: HTMLElement | null,
	strings: PercentStrings = EN_STRINGS,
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

	const riseEl = $<HTMLInputElement>('rise-input');
	const runEl = $<HTMLInputElement>('run-input');
	const decimalEl = $<HTMLInputElement>('decimal-input');
	const numEl = $<HTMLInputElement>('num-input');
	const denEl = $<HTMLInputElement>('den-input');
	const percentEl = $<HTMLInputElement>('percent-input');
	const calcBtn = $<HTMLButtonElement>('calculate-btn');
	const resetBtn = $<HTMLButtonElement>('reset-btn');
	const tryBtn = $<HTMLButtonElement>('try-example-btn');
	const errorEl = $('calc-error');
	const statusEl = $('result-status');
	const emptyEl = $('result-empty');
	const contentEl = $('result-content');
	const primaryEl = $('primary-result');
	const primarySubEl = $('primary-sub');
	const primaryNoteEl = $('primary-note');
	const copyBtn = $<HTMLButtonElement>('copy-btn');
	const copyFeedback = $('copy-feedback');
	const graphContainer = $('graph-container');
	const graphDesc = $('graph-desc');
	const stepsList = $('steps-list');
	const stepsEmpty = $('steps-empty');

	let mode: PercentMode = 'rise-run';
	let calculated = true;
	let lastGood: PercentComputation | null = null;

	const graphLabels: PercentGraphLabels = {
		title: ui(strings, 'graphTitle'),
		description: ui(strings, 'graphDescription'),
		originLabel: ui(strings, 'graphOriginLabel'),
		emptyText: ui(strings, 'graphEmptyText'),
		runLabel: tpl(strings, 'graphRunLabel'),
		riseLabel: tpl(strings, 'graphRiseLabel'),
		endpointAriaDraggable: tpl(strings, 'graphEndpointAriaDraggable'),
		endpointAriaStatic: tpl(strings, 'graphEndpointAriaStatic'),
		endpointValueText: tpl(strings, 'graphEndpointValueText'),
	};
	const graph = createPercentGraph(graphContainer, {
		onEndpointChange: (ep: TriangleEndpoint) => {
			if (mode !== 'rise-run') return;
			riseEl.value = String(ep.rise);
			runEl.value = String(ep.run);
			if (calculated) recompute(false);
		},
	}, graphLabels);

	function setMode(next: PercentMode, focusTab = false): void {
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
		tab.addEventListener('click', () => setMode(tab.dataset.modeTab as PercentMode));
		tab.addEventListener('keydown', (ev) => {
			let next: number | null = null;
			if (ev.key === 'ArrowRight') next = (i + 1) % tabs.length;
			else if (ev.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
			else if (ev.key === 'Home') next = 0;
			else if (ev.key === 'End') next = tabs.length - 1;
			if (next !== null) {
				ev.preventDefault();
				setMode(tabs[next].dataset.modeTab as PercentMode, true);
			}
		});
	});

	type Derived =
		| { ok: true; outcome: PercentOutcome }
		| { ok: false; message: string };

	function readNumber(
		el: HTMLInputElement,
	): { ok: true; value: Fraction } | { ok: false; message: string } {
		const parsed = parseNumber(el.value);
		if (parsed.ok) return parsed;
		return { ok: false, message: resolveMathError(errors, parsed.error) };
	}

	function derive(): Derived {
		if (mode === 'rise-run') {
			const rise = readNumber(riseEl);
			const run = readNumber(runEl);
			if (!rise.ok) return { ok: false, message: rise.message };
			if (!run.ok) return { ok: false, message: run.message };
			return {
				ok: true,
				outcome: computePercentFromRiseRun(rise.value, run.value, strings),
			};
		}
		if (mode === 'decimal') {
			const m = readNumber(decimalEl);
			if (!m.ok) return { ok: false, message: m.message };
			return { ok: true, outcome: computePercentFromSlope(m.value, 'decimal', strings) };
		}
		if (mode === 'fractional') {
			const num = readNumber(numEl);
			const den = readNumber(denEl);
			if (!num.ok) return { ok: false, message: num.message };
			if (!den.ok) return { ok: false, message: den.message };
			if (den.value.isZero()) {
				return {
					ok: false,
					message: tpl(strings, 'errorDenominatorZero'),
				};
			}
			return {
				ok: true,
				outcome: computePercentFromSlope(num.value.div(den.value), 'fractional', strings),
			};
		}
		const p = readNumber(percentEl);
		if (!p.ok) return { ok: false, message: p.message };
		return { ok: true, outcome: computeDecimalFromPercent(p.value, strings) };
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
		graph.render({ endpoint: null, hypotenuseLabel: null, draggable: false });
		graphDesc.textContent = tpl(strings, 'graphDescEmpty');
		lastGood = null;
	}

	function clearError(): void {
		errorEl.textContent = '';
		errorEl.hidden = true;
	}

	function renderResults(result: PercentComputation): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		primaryEl.textContent = formatPercentDisplay(result.percent);
		primarySubEl.textContent =
			result.mode === 'percent-to-decimal'
				? tpl(strings, 'primarySubPercentToDecimal', { slope: display(result.slope) })
				: tpl(strings, 'primarySubDecimal', {
						slope: display(result.slope),
						decimal: fmtDecimal(result.slope.toNumber()),
					});
		primaryNoteEl.textContent =
			result.percent.isNegative()
				? tpl(strings, 'noteNegative')
				: result.percent.isZero()
					? tpl(strings, 'noteZero')
					: tpl(strings, 'notePositive');

		const set = (id: string, value: string) => {
			const el = rootEl.querySelector(`#${id}`);
			if (el) el.textContent = value;
		};
		set('res-slope', display(result.slope));
		set('res-decimal', fmtDecimal(result.slope.toNumber()));
		set('res-percent', formatPercentDisplay(result.percent));
		set('res-rise', result.rise ? display(result.rise) : '—');
		set('res-run', result.run ? display(result.run) : '—');

		// Graph: triangle from rise/run, or from the slope with run = 1.
		const runNum = result.run ? result.run.toNumber() : 1;
		const riseNum = result.rise ? result.rise.toNumber() : result.slope.toNumber();
		graph.render({
			endpoint: { run: runNum, rise: riseNum },
			hypotenuseLabel: formatPercentDisplay(result.percent),
			draggable: mode === 'rise-run',
		});
		graphDesc.textContent =
			result.rise !== null && result.run !== null
				? tpl(strings, 'graphDescRiseRun', {
						rise: display(result.rise),
						run: display(result.run),
						percent: formatPercentDisplay(result.percent),
					})
				: tpl(strings, 'graphDescSlope', {
						slope: display(result.slope),
						percent: formatPercentDisplay(result.percent),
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
		const derived = derive();
		if (!derived.ok) {
			showError(derived.message);
			return;
		}
		if (!derived.outcome.ok) {
			showError(derived.outcome.message);
			return;
		}
		lastGood = derived.outcome.result;
		renderResults(lastGood);
		renderSteps(lastGood.steps);
		if (announce) {
			statusEl.textContent = tpl(strings, 'statusResult', {
				percent: formatPercentDisplay(lastGood.percent),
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
		for (const el of [riseEl, runEl, decimalEl, numEl, denEl, percentEl]) {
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
		graph.render({ endpoint: null, hypotenuseLabel: null, draggable: false });
		graphDesc.textContent = tpl(strings, 'graphDescEmpty');
	});

	function loadExample(nextMode: PercentMode, values: Record<string, string>): void {
		setMode(nextMode);
		if (values.rise !== undefined) riseEl.value = values.rise;
		if (values.run !== undefined) runEl.value = values.run;
		if (values.value !== undefined) decimalEl.value = values.value;
		if (values.num !== undefined) numEl.value = values.num;
		if (values.den !== undefined) denEl.value = values.den;
		if (values.percent !== undefined) percentEl.value = values.percent;
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	tryBtn.addEventListener('click', () => loadExample('rise-run', { rise: '5', run: '20' }));

	document.addEventListener('click', (ev) => {
		const btn = (ev.target as HTMLElement).closest('[data-try-example]');
		if (!btn) return;
		const el = btn as HTMLElement;
		const nextMode = (el.dataset.mode ?? 'rise-run') as PercentMode;
		loadExample(nextMode, {
			rise: el.dataset.rise ?? '',
			run: el.dataset.run ?? '',
			value: el.dataset.value ?? '',
			num: el.dataset.num ?? '',
			den: el.dataset.den ?? '',
			percent: el.dataset.percent ?? '',
		});
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const r = lastGood;
		const lines = [
			tpl(strings, 'copyTitle'),
			tpl(strings, 'copyPercent', { percent: formatPercentDisplay(r.percent) }),
			tpl(strings, 'copySlope', {
				slope: display(r.slope),
				decimal: fmtDecimal(r.slope.toNumber()),
			}),
			r.rise !== null
				? tpl(strings, 'copyRiseRun', {
						rise: display(r.rise),
						run: display(r.run as Fraction),
					})
				: tpl(strings, 'copyRiseRunEmpty'),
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

	const liveInputs = [riseEl, runEl, decimalEl, numEl, denEl, percentEl];
	for (const input of liveInputs) {
		input.addEventListener('input', () => {
			if (!calculated) {
				clearError();
				return;
			}
			recompute(false);
		});
	}

	if (window.matchMedia('(max-width: 900px)').matches) {
		const gd = document.getElementById('graph-details') as HTMLDetailsElement | null;
		const dd = document.getElementById('details-details') as HTMLDetailsElement | null;
		if (gd) gd.open = false;
		if (dd) dd.open = false;
	}

	recompute(false);
}
