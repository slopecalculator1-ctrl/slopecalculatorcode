/**
 * riseOverRun.ts — Rise Over Run calculator (P09, expansion).
 * Pure computation + DOM wiring. The math engine (src/lib/math) is the
 * only place calculations happen; results, graph, steps and copied text
 * are all rendered from the same validated computation.
 *
 * Modes: Find Slope / Find Rise / Find Run.
 * Formulas: m = Rise / Run; Rise = m × Run; Run = Rise / m.
 *
 * Reverse-calculation rules (never produce an invalid zero-run solution):
 * - run = 0 → no finite slope.
 * - rise = 0 and run = 0 → no unique direction.
 * - Find Run with m = 0 and rise = 0 → run is undetermined (any nonzero
 *   run gives slope 0).
 * - Find Run with m = 0 and rise ≠ 0 → no valid finite run.
 * - Find Run with rise = 0 and m ≠ 0 → no valid finite run (run 0 would
 *   leave the direction undefined).
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STRINGS below ({ui} = static labels, {templates} = strings with
 * {placeholders} filled from structured data). The compute functions
 * and initRiseOverRunCalculator() take `strings = EN_STRINGS` as an
 * optional last parameter; callers that pass nothing get byte-identical
 * English output. Parse errors from src/lib/math (invalid input text)
 * pass through untranslated: they are shared across calculators and
 * localising them is a later cross-calculator job.
 */
import {
	Fraction,
	parseNumber,
	slopeFromRiseRun,
	type Step,
} from '../math/index.js';
import {
	createRiseOverRunGraph,
	type TriangleEndpoint,
	type TriangleLabels,
} from '../graphing/triangleGraph.js';
import type { CalculatorStrings } from '../../i18n/content.js';
import {
	resolveMathError,
	type SharedErrors,
} from '../../i18n/errorMessages.js';

/** Strings type for this calculator: the shared CalculatorStrings shape. */
export type RiseOverRunStrings = CalculatorStrings;

/**
 * All user-facing strings this calculator produces, in English.
 * `ui` = static labels (no placeholders). `templates` = strings with
 * {placeholders}, filled from structured data at render time.
 * Placeholder names must never be renamed by translators — the code
 * fills them by name. This object is pasted verbatim into
 * src/i18n/pages/rise-over-run-calculator/en.json (`calculator`
 * key) via `node --experimental-strip-types
 * scripts/dump-calc-strings.mjs riseOverRun`; never hand-copy it.
 */
export const EN_STRINGS: RiseOverRunStrings = {
	ui: {
		calculatorHeading: 'Rise over run calculator',
		modeLabel: 'Calculator mode',
		modeFindSlope: 'Find Slope',
		modeFindRise: 'Find Rise',
		modeFindRun: 'Find Run',
		riseLabel: 'Rise (vertical change)',
		runLabel: 'Run (horizontal change)',
		slopeLabel: 'Slope',
		inputHint: 'Enter a number, decimal, or fraction.',
		findRiseHint: 'Enter the slope and the run to find the rise.',
		findRunHint: 'Enter the rise and the slope to find the run.',
		calculateButton: 'Calculate',
		resetButton: 'Reset',
		tryExampleButton: 'Try an Example',
		resultsHeading: 'Result',
		resultEmptyInitial: 'Enter the rise and the run to find the slope.',
		resultLabel: 'Slope',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		detailsSummary: 'Detailed results',
		detailSlopeExact: 'Slope (exact fraction)',
		detailSlopeDecimal: 'Slope (decimal)',
		detailRise: 'Rise',
		detailRun: 'Run',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you calculate.',
		graphTitle: 'Rise over run triangle',
		graphDescription: 'Interactive right triangle. Drag the endpoint to change the rise and run; the slope ratio updates with it.',
		graphOriginLabel: 'O (0, 0)',
	},
	templates: {
		errorBothZero: 'Rise and run are both zero, so there is no unique direction and no slope to calculate.',
		errorRunZero: 'The slope is undefined because the horizontal change is zero.',
		errorRunUndetermined: 'With a slope of 0 and a rise of 0, the run is undetermined — any nonzero run gives a slope of 0.',
		errorRunNoValid: 'With a slope of 0, the rise must be 0. There is no valid finite run for a nonzero rise.',
		errorRunRiseZero: 'With a rise of 0 and a nonzero slope, there is no valid finite run — a run of 0 would leave the direction undefined.',
		errorEmpty: 'Check the inputs above — the calculation cannot be completed yet.',
		graphDescEmpty: 'No triangle is shown yet. Enter valid values to draw the rise over run triangle.',
		graphDesc: 'Right triangle with rise {rise} and run {run}. The slope is {slope}.',
		graphDescUndefined: 'Right triangle with rise {rise} and run {run}. The slope is undefined.',
		noteRunZeroRise: 'With a run of 0, the rise is 0 — but rise 0 with run 0 does not determine a unique direction.',
		primarySubDecimal: 'Decimal: {decimal}',
		primaryNoteNegative: 'Negative slope — the line falls from left to right.',
		primaryNoteZero: 'Zero slope — the line is horizontal.',
		primaryNotePositive: 'Positive slope — the line rises from left to right.',
		primarySubSlopeRun: 'Slope: {slope} · Run: {run}',
		primaryNoteRise: 'Rise = slope × run = {slope} × {run}.',
		primarySubSlopeRise: 'Slope: {slope} · Rise: {rise}',
		primaryNoteRun: 'Run = rise / slope = {rise} / {slope}.',
		detailSlopeUndefined: 'Undefined',
		graphHypotenuse: 'm = {slope}',
		graphHypotenuseUndefined: 'Undefined slope',
		statusSlope: 'Slope is {slope}.',
		statusRise: 'Rise is {rise}.',
		statusRun: 'Run is {run}.',
		statusReset: 'Calculator reset. Enter values to calculate rise, run, or slope.',
		copyTitle: 'Rise Over Run Calculator — CalculatorSlope',
		copySlope: 'Slope: {slope} (exact), decimal {decimal}',
		copySlopeUndefined: 'Slope: Undefined',
		copyRise: 'Rise: {rise}',
		copyRiseEmpty: 'Rise: —',
		copyRun: 'Run: {run}',
		copyRunEmpty: 'Run: —',
		copySuccess: 'Copied to clipboard.',
		copyFailed: 'Copy failed — select the results manually.',
		graphRunLabel: 'Run: {run}',
		graphRiseLabel: 'Rise: {rise}',
		graphEmptyText: 'Enter values to draw the slope triangle.',
		graphEndpointAriaDraggable: 'Triangle endpoint at run {run}, rise {rise}. Use arrow keys to move it.',
		graphEndpointAriaStatic: 'Triangle endpoint at run {run}, rise {rise}',
		graphEndpointValueText: 'run {run}, rise {rise}',
		stepTitleIdentifyRiseRun: 'Step 1: Identify the rise and the run',
		stepIdentifyRiseRunDetail: 'The rise is {rise} and the run is {run}.',
		stepIdentifyRiseRunResult: 'Rise = {rise}, Run = {run}',
		stepTitleSlopeFormula: 'Step 2: Write the rise over run formula',
		slopeFormula: 'm = Rise / Run',
		stepSlopeFormulaDetail: 'The slope is the vertical change divided by the horizontal change.',
		stepTitleSubstituteSlope: 'Step 3: Substitute the values',
		stepSubstituteSlopeFormula: 'm = {rise} / {run}',
		stepSubstituteSlopeDetail: 'Replace Rise with {rise} and Run with {run}.',
		stepTitleSimplifySlope: 'Step 4: Simplify and state the result',
		stepSimplifySlopeDetail: '{rise} / {run} simplifies to {slope}, so the slope is {slope}.',
		stepSimplifySlopeResult: 'Slope = {slope}',
		stepTitleIdentifySlopeRun: 'Step 1: Identify the slope and the run',
		stepIdentifySlopeRunDetail: 'The slope is {slope} and the run is {run}.',
		stepIdentifySlopeRunResult: 'Slope = {slope}, Run = {run}',
		stepTitleRiseFormula: 'Step 2: Write the rise formula',
		riseFormula: 'Rise = m × Run',
		stepRiseFormulaDetail: 'Rise over run says m = Rise / Run, so multiplying both sides by the run gives Rise = m × Run.',
		stepTitleSubstituteRise: 'Step 3: Substitute and state the result',
		stepSubstituteRiseFormula: 'Rise = {slope} × {run}',
		stepSubstituteRiseDetail: '{slope} × {run} = {rise}, so the rise is {rise}.',
		stepSubstituteRiseResult: 'Rise = {rise}',
		stepTitleIdentifyRiseSlope: 'Step 1: Identify the rise and the slope',
		stepIdentifyRiseSlopeDetail: 'The rise is {rise} and the slope is {slope}.',
		stepIdentifyRiseSlopeResult: 'Rise = {rise}, Slope = {slope}',
		stepTitleRunFormula: 'Step 2: Write the run formula',
		runFormula: 'Run = Rise / m',
		stepRunFormulaDetail: 'Rise over run says m = Rise / Run, so rearranging gives Run = Rise / m.',
		stepTitleSubstituteRun: 'Step 3: Substitute and state the result',
		stepSubstituteRunFormula: 'Run = {rise} / {slope}',
		stepSubstituteRunDetail: '{rise} / {slope} = {run}, so the run is {run}.',
		stepSubstituteRunResult: 'Run = {run}',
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
	strings: RiseOverRunStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const raw = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(raw, vars);
}

/** Look a static UI label up in `strings` (EN fallback as above). */
function ui(strings: RiseOverRunStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

export type RiseOverRunMode = 'find-slope' | 'find-rise' | 'find-run';

export interface RiseOverRunComputation {
	mode: RiseOverRunMode;
	/** Slope as a fraction. Null when undefined (run = 0). */
	slope: Fraction | null;
	rise: Fraction | null;
	run: Fraction | null;
	/** Note for undetermined / no-direction cases. */
	note: string | null;
	steps: Step[];
}

export type RiseOverRunOutcome =
	| { ok: true; result: RiseOverRunComputation }
	| { ok: false; message: string };

/** Unicode minus sign (U+2212), used in every rendered string. */
const MINUS = '−';

function display(f: Fraction): string {
	return f.toString().replace('-', MINUS);
}

export function computeFindSlope(
	rise: Fraction,
	run: Fraction,
	strings: RiseOverRunStrings = EN_STRINGS,
): RiseOverRunOutcome {
	if (rise.isZero() && run.isZero()) {
		return {
			ok: false,
			message: tpl(strings, 'errorBothZero'),
		};
	}
	if (run.isZero()) {
		return {
			ok: false,
			message: tpl(strings, 'errorRunZero'),
		};
	}
	const result = slopeFromRiseRun(rise, run);
	const slope = result.slope as Fraction;
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepTitleIdentifyRiseRun'),
			detail: tpl(strings, 'stepIdentifyRiseRunDetail', {
				rise: display(rise),
				run: display(run),
			}),
			result: tpl(strings, 'stepIdentifyRiseRunResult', {
				rise: display(rise),
				run: display(run),
			}),
		},
		{
			title: tpl(strings, 'stepTitleSlopeFormula'),
			formula: tpl(strings, 'slopeFormula'),
			detail: tpl(strings, 'stepSlopeFormulaDetail'),
			result: tpl(strings, 'slopeFormula'),
		},
		{
			title: tpl(strings, 'stepTitleSubstituteSlope'),
			substitution: tpl(strings, 'stepSubstituteSlopeFormula', {
				rise: display(rise),
				run: display(run),
			}),
			detail: tpl(strings, 'stepSubstituteSlopeDetail', {
				rise: display(rise),
				run: display(run),
			}),
			result: tpl(strings, 'stepSubstituteSlopeFormula', {
				rise: display(rise),
				run: display(run),
			}),
		},
		{
			title: tpl(strings, 'stepTitleSimplifySlope'),
			detail: tpl(strings, 'stepSimplifySlopeDetail', {
				rise: display(rise),
				run: display(run),
				slope: display(slope),
			}),
			result: tpl(strings, 'stepSimplifySlopeResult', {
				slope: display(slope),
			}),
		},
	];
	return {
		ok: true,
		result: { mode: 'find-slope', slope, rise, run, note: null, steps },
	};
}

export function computeFindRise(
	m: Fraction,
	run: Fraction,
	strings: RiseOverRunStrings = EN_STRINGS,
): RiseOverRunOutcome {
	const rise = m.mul(run);
	const note = run.isZero() ? tpl(strings, 'noteRunZeroRise') : null;
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepTitleIdentifySlopeRun'),
			detail: tpl(strings, 'stepIdentifySlopeRunDetail', {
				slope: display(m),
				run: display(run),
			}),
			result: tpl(strings, 'stepIdentifySlopeRunResult', {
				slope: display(m),
				run: display(run),
			}),
		},
		{
			title: tpl(strings, 'stepTitleRiseFormula'),
			formula: tpl(strings, 'riseFormula'),
			detail: tpl(strings, 'stepRiseFormulaDetail'),
			result: tpl(strings, 'riseFormula'),
		},
		{
			title: tpl(strings, 'stepTitleSubstituteRise'),
			substitution: tpl(strings, 'stepSubstituteRiseFormula', {
				slope: display(m),
				run: display(run),
			}),
			detail: tpl(strings, 'stepSubstituteRiseDetail', {
				slope: display(m),
				run: display(run),
				rise: display(rise),
			}),
			result: tpl(strings, 'stepSubstituteRiseResult', {
				rise: display(rise),
			}),
		},
	];
	return {
		ok: true,
		result: { mode: 'find-rise', slope: m, rise, run, note, steps },
	};
}

export function computeFindRun(
	rise: Fraction,
	m: Fraction,
	strings: RiseOverRunStrings = EN_STRINGS,
): RiseOverRunOutcome {
	if (m.isZero()) {
		if (rise.isZero()) {
			return {
				ok: false,
				message: tpl(strings, 'errorRunUndetermined'),
			};
		}
		return {
			ok: false,
			message: tpl(strings, 'errorRunNoValid'),
		};
	}
	if (rise.isZero()) {
		return {
			ok: false,
			message: tpl(strings, 'errorRunRiseZero'),
		};
	}
	const run = rise.div(m);
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepTitleIdentifyRiseSlope'),
			detail: tpl(strings, 'stepIdentifyRiseSlopeDetail', {
				rise: display(rise),
				slope: display(m),
			}),
			result: tpl(strings, 'stepIdentifyRiseSlopeResult', {
				rise: display(rise),
				slope: display(m),
			}),
		},
		{
			title: tpl(strings, 'stepTitleRunFormula'),
			formula: tpl(strings, 'runFormula'),
			detail: tpl(strings, 'stepRunFormulaDetail'),
			result: tpl(strings, 'runFormula'),
		},
		{
			title: tpl(strings, 'stepTitleSubstituteRun'),
			substitution: tpl(strings, 'stepSubstituteRunFormula', {
				rise: display(rise),
				slope: display(m),
			}),
			detail: tpl(strings, 'stepSubstituteRunDetail', {
				rise: display(rise),
				slope: display(m),
				run: display(run),
			}),
			result: tpl(strings, 'stepSubstituteRunResult', {
				run: display(run),
			}),
		},
	];
	return {
		ok: true,
		result: { mode: 'find-run', slope: m, rise, run, note: null, steps },
	};
}

// ---------- DOM wiring ----------

function fmtDecimal(n: number): string {
	const r = Math.round(n * 1000000) / 1000000;
	return (Object.is(r, -0) ? '0' : String(r)).replace('-', MINUS);
}

export function initRiseOverRunCalculator(
	root: HTMLElement | null,
	strings: RiseOverRunStrings = EN_STRINGS,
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
	const slopeRiseEl = $<HTMLInputElement>('slope-rise-input');
	const runRiseEl = $<HTMLInputElement>('run-rise-input');
	const riseRunEl = $<HTMLInputElement>('rise-run-input');
	const slopeRunEl = $<HTMLInputElement>('slope-run-input');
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

	let mode: RiseOverRunMode = 'find-slope';
	let calculated = true;
	let lastGood: RiseOverRunComputation | null = null;

	const graphLabels: TriangleLabels = {
		runLabel: tpl(strings, 'graphRunLabel'),
		riseLabel: tpl(strings, 'graphRiseLabel'),
		originLabel: ui(strings, 'graphOriginLabel'),
		emptyText: tpl(strings, 'graphEmptyText'),
		endpointAriaDraggable: tpl(strings, 'graphEndpointAriaDraggable'),
		endpointAriaStatic: tpl(strings, 'graphEndpointAriaStatic'),
		endpointValueText: tpl(strings, 'graphEndpointValueText'),
	};
	const graph = createRiseOverRunGraph(
		graphContainer,
		{
			onEndpointChange: (ep: TriangleEndpoint) => {
				// Dragging the triangle endpoint edits rise/run in Find Slope mode,
				// and the known rise/run pair in the reverse modes.
				if (mode === 'find-slope') {
					riseEl.value = String(ep.rise);
					runEl.value = String(ep.run);
				} else if (mode === 'find-rise') {
					runRiseEl.value = String(ep.run);
					slopeRiseEl.value = lastGood ? lastGood.slope?.toString() ?? '' : slopeRiseEl.value;
				} else {
					riseRunEl.value = String(ep.rise);
					slopeRunEl.value = lastGood ? lastGood.slope?.toString() ?? '' : slopeRunEl.value;
				}
				if (calculated) recompute(false);
			},
		},
		graphLabels,
	);

	function setMode(next: RiseOverRunMode, focusTab = false): void {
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
		tab.addEventListener('click', () => setMode(tab.dataset.modeTab as RiseOverRunMode));
		tab.addEventListener('keydown', (ev) => {
			let next: number | null = null;
			if (ev.key === 'ArrowRight') next = (i + 1) % tabs.length;
			else if (ev.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
			else if (ev.key === 'Home') next = 0;
			else if (ev.key === 'End') next = tabs.length - 1;
			if (next !== null) {
				ev.preventDefault();
				setMode(tabs[next].dataset.modeTab as RiseOverRunMode, true);
			}
		});
	});

	type Derived =
		| { ok: true; outcome: RiseOverRunOutcome }
		| { ok: false; message: string };

	function readNumber(
		el: HTMLInputElement,
	): { ok: true; value: Fraction } | { ok: false; message: string } {
		const parsed = parseNumber(el.value);
		if (parsed.ok) return parsed;
		return { ok: false, message: resolveMathError(errors, parsed.error) };
	}

	function derive(): Derived {
		if (mode === 'find-slope') {
			const rise = readNumber(riseEl);
			const run = readNumber(runEl);
			if (!rise.ok) return { ok: false, message: rise.message };
			if (!run.ok) return { ok: false, message: run.message };
			return { ok: true, outcome: computeFindSlope(rise.value, run.value, strings) };
		}
		if (mode === 'find-rise') {
			const m = readNumber(slopeRiseEl);
			const run = readNumber(runRiseEl);
			if (!m.ok) return { ok: false, message: m.message };
			if (!run.ok) return { ok: false, message: run.message };
			return { ok: true, outcome: computeFindRise(m.value, run.value, strings) };
		}
		const rise = readNumber(riseRunEl);
		const m = readNumber(slopeRunEl);
		if (!rise.ok) return { ok: false, message: rise.message };
		if (!m.ok) return { ok: false, message: m.message };
		return { ok: true, outcome: computeFindRun(rise.value, m.value, strings) };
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

	function renderResults(result: RiseOverRunComputation): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		if (result.mode === 'find-slope') {
			primaryEl.textContent = display(result.slope as Fraction);
			primarySubEl.textContent = tpl(strings, 'primarySubDecimal', {
				decimal: fmtDecimal((result.slope as Fraction).toNumber()),
			});
			primaryNoteEl.textContent =
				(result.slope as Fraction).isNegative()
					? tpl(strings, 'primaryNoteNegative')
					: (result.slope as Fraction).isZero()
						? tpl(strings, 'primaryNoteZero')
						: tpl(strings, 'primaryNotePositive');
		} else if (result.mode === 'find-rise') {
			primaryEl.textContent = display(result.rise as Fraction);
			primarySubEl.textContent = tpl(strings, 'primarySubSlopeRun', {
				slope: display(result.slope as Fraction),
				run: display(result.run as Fraction),
			});
			primaryNoteEl.textContent =
				result.note ??
				tpl(strings, 'primaryNoteRise', {
					slope: display(result.slope as Fraction),
					run: display(result.run as Fraction),
				});
		} else {
			primaryEl.textContent = display(result.run as Fraction);
			primarySubEl.textContent = tpl(strings, 'primarySubSlopeRise', {
				slope: display(result.slope as Fraction),
				rise: display(result.rise as Fraction),
			});
			primaryNoteEl.textContent =
				result.note ??
				tpl(strings, 'primaryNoteRun', {
					rise: display(result.rise as Fraction),
					slope: display(result.slope as Fraction),
				});
		}

		const set = (id: string, value: string) => {
			const el = rootEl.querySelector(`#${id}`);
			if (el) el.textContent = value;
		};
		set('res-slope', result.slope ? display(result.slope) : tpl(strings, 'detailSlopeUndefined'));
		set(
			'res-slope-decimal',
			result.slope ? fmtDecimal(result.slope.toNumber()) : '—',
		);
		set('res-rise', result.rise ? display(result.rise) : '—');
		set('res-run', result.run ? display(result.run) : '—');

		const runNum = result.run ? result.run.toNumber() : 0;
		const riseNum = result.rise ? result.rise.toNumber() : 0;
		graph.render({
			endpoint: { run: runNum, rise: riseNum },
			hypotenuseLabel:
				result.slope !== null
					? tpl(strings, 'graphHypotenuse', { slope: display(result.slope) })
					: tpl(strings, 'graphHypotenuseUndefined'),
			draggable: true,
		});
		const descVars = {
			rise: result.rise ? display(result.rise) : '—',
			run: result.run ? display(result.run) : '—',
		};
		graphDesc.textContent =
			result.slope !== null
				? tpl(strings, 'graphDesc', {
						...descVars,
						slope: display(result.slope),
					})
				: tpl(strings, 'graphDescUndefined', descVars);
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
			const r = lastGood;
			statusEl.textContent =
				r.mode === 'find-slope'
					? tpl(strings, 'statusSlope', { slope: display(r.slope as Fraction) })
					: r.mode === 'find-rise'
						? tpl(strings, 'statusRise', { rise: display(r.rise as Fraction) })
						: tpl(strings, 'statusRun', { run: display(r.run as Fraction) });
		}
	}

	calcBtn.addEventListener('click', () => {
		calculated = true;
		recompute(true);
	});

	resetBtn.addEventListener('click', () => {
		calculated = false;
		lastGood = null;
		for (const el of [riseEl, runEl, slopeRiseEl, runRiseEl, riseRunEl, slopeRunEl]) {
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

	function loadExample(nextMode: RiseOverRunMode, values: Record<string, string>): void {
		setMode(nextMode);
		if (values.rise !== undefined) riseEl.value = values.rise;
		if (values.run !== undefined) runEl.value = values.run;
		if (values.slopeRise !== undefined) slopeRiseEl.value = values.slopeRise;
		if (values.runRise !== undefined) runRiseEl.value = values.runRise;
		if (values.riseRun !== undefined) riseRunEl.value = values.riseRun;
		if (values.slopeRun !== undefined) slopeRunEl.value = values.slopeRun;
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	tryBtn.addEventListener('click', () =>
		loadExample('find-slope', { rise: '6', run: '8' }),
	);

	document.addEventListener('click', (ev) => {
		const btn = (ev.target as HTMLElement).closest('[data-try-example]');
		if (!btn) return;
		const el = btn as HTMLElement;
		const nextMode = (el.dataset.mode ?? 'find-slope') as RiseOverRunMode;
		loadExample(nextMode, {
			rise: el.dataset.rise ?? '',
			run: el.dataset.run ?? '',
			slopeRise: el.dataset.slopeRise ?? '',
			runRise: el.dataset.runRise ?? '',
			riseRun: el.dataset.riseRun ?? '',
			slopeRun: el.dataset.slopeRun ?? '',
		});
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const r = lastGood;
		const lines = [
			tpl(strings, 'copyTitle'),
			r.slope
				? tpl(strings, 'copySlope', {
						slope: display(r.slope),
						decimal: fmtDecimal(r.slope.toNumber()),
					})
				: tpl(strings, 'copySlopeUndefined'),
			r.rise
				? tpl(strings, 'copyRise', { rise: display(r.rise) })
				: tpl(strings, 'copyRiseEmpty'),
			r.run
				? tpl(strings, 'copyRun', { run: display(r.run) })
				: tpl(strings, 'copyRunEmpty'),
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

	const liveInputs = [riseEl, runEl, slopeRiseEl, runRiseEl, riseRunEl, slopeRunEl];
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
