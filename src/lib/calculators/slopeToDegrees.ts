/**
 * slopeToDegrees.ts — Slope to Degrees calculator (P04).
 * Pure computation + DOM wiring. The math engine (src/lib/math/angle)
 * is the only place calculations happen; results, graph, steps and
 * copied text are all rendered from the same validated computation.
 *
 * Modes: Slope→Degrees, Degrees→Slope, %→Degrees.
 * Formulas: θ = arctan(m) × 180/π; m = tan(θ × π/180);
 *           θ = arctan(p / 100) × 180/π.
 *
 * Angle conventions (never silently mixed):
 * - Signed angle: arctan(m), range (-90, 90). Negative when the line falls.
 * - Inclination: the same line from the positive x-axis in [0, 180);
 *   for a negative slope this is the signed angle + 180.
 * - Vertical line: inclination 90, slope undefined.
 * - tan is undefined at 90° + k·180°: singular angles are detected
 *   explicitly and never shown as a misleading large finite slope.
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STRINGS below ({ui} = static labels, {templates} = strings with
 * {placeholders} filled from structured data). The compute functions
 * and initSlopeToDegreesCalculator() take `strings = EN_STRINGS` as
 * an optional last parameter; callers that pass nothing get
 * byte-identical English output. Parse errors from src/lib/math
 * (invalid input text) pass through untranslated: they are shared
 * across calculators and localising them is a later
 * cross-calculator job.
 */
import {
	Fraction,
	parseNumber,
	angleToSlope,
	isSingularAngle,
	percentToSlope,
	slopeToInclinationDeg,
	slopeToSignedAngleDeg,
	type Step,
} from '../math/index.js';
import { createAngleGraph, type AngleGraphLabels } from '../graphing/angleGraph.js';
import type { CalculatorStrings } from '../../i18n/content.js';
import {
	resolveMathError,
	type SharedErrors,
} from '../../i18n/errorMessages.js';

/** Strings type for this calculator: the shared CalculatorStrings shape. */
export type SlopeToDegreesStrings = CalculatorStrings;

/**
 * All user-facing strings this calculator produces, in English.
 * `ui` = static labels (no placeholders). `templates` = strings with
 * {placeholders}, filled from structured data at render time.
 * Placeholder names must never be renamed by translators — the code
 * fills them by name. This object is pasted verbatim into
 * src/i18n/pages/slope-to-degrees-calculator/en.json (`calculator`
 * key) via `node --experimental-strip-types
 * scripts/dump-calc-strings.mjs slopeToDegrees`; never hand-copy it.
 */
export const EN_STRINGS: SlopeToDegreesStrings = {
	ui: {
		calculatorHeading: 'Slope to degrees calculator',
		modeLabel: 'Calculator mode',
		modeSlopeToDegrees: 'Slope to Degrees',
		modeDegreesToSlope: 'Degrees to Slope',
		modePercentToDegrees: 'Percent to Degrees',
		slopeLabel: 'Slope',
		inputHint: 'Enter a number, decimal, or fraction.',
		angleLabel: 'Angle (degrees)',
		angleHint: 'Enter an angle in degrees. At 90° (and 90° + k · 180°) the tangent is undefined and the line is vertical.',
		sliderLabel: 'Adjust the angle',
		percentLabel: 'Slope percentage',
		percentHint: 'Enter the slope percentage as a number, for example 100 for 100%.',
		calculateButton: 'Convert to Degrees',
		resetButton: 'Reset',
		tryExampleButton: 'Try an Example',
		resultsHeading: 'Result',
		resultEmptyInitial: 'Enter a slope to convert it to degrees.',
		resultLabel: 'Signed angle',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		detailsSummary: 'Detailed results',
		detailSlopeExact: 'Slope (exact fraction)',
		detailSlopeDecimal: 'Slope (decimal)',
		detailSigned: 'Signed angle',
		detailInclination: 'Inclination',
		detailPercent: 'Slope percentage',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you convert the slope.',
		graphAriaLabel: 'Interactive slope angle graph',
		graphTitle: 'Slope angle graph',
		graphDescription: 'Interactive graph showing the slope line and its angle to the horizontal. Drag the endpoint to change the angle, or use the arrow keys when it is focused.',
		graphVerticalTheta: 'θ = 90°',
		graphUndefinedSlope: 'Undefined slope',
		graphOriginLabel: 'O (0, 0)',
	},
	templates: {
		errorSingular: 'The tangent is undefined at 90° (and at 90° + k · 180°), so this angle has no finite slope — the line is vertical.',
		errorTangentUndefined: 'The tangent is undefined at this angle, so the line is vertical and has no finite slope.',
		errorEmpty: 'Check the inputs above — the angle cannot be calculated yet.',
		graphDescEmpty: 'No angle is shown yet. Enter valid values to draw the slope line and its angle.',
		graphDescVertical: 'Graph of a vertical line. The inclination is 90° and the slope is undefined.',
		graphDescLine: 'Graph of a line with slope {slope}. The signed angle is {signed} and the inclination is {inclination}.',
		primaryVertical: 'Undefined slope',
		primarySubVertical: 'Inclination: 90° — the line is vertical.',
		primaryNoteVertical: 'A vertical line has no finite slope, so there is no slope angle to convert from.',
		primarySub: 'Inclination: {inclination} · Slope: {slope}',
		primaryNoteNegative: 'Negative slope — the signed angle is negative and the inclination is the signed angle plus 180°.',
		primaryNoteZero: 'Horizontal line — the slope is 0 and the angle is 0°.',
		primaryNotePositive: 'Positive slope — the line rises from left to right.',
		detailSlopeUndefined: 'Undefined',
		statusVertical: 'The line is vertical: inclination 90°, slope undefined.',
		statusResult: 'Signed angle is {signed}, inclination {inclination}.',
		statusReset: 'Calculator reset. Enter values to convert between slope and degrees.',
		copyTitle: 'Slope to Degrees Calculator — CalculatorSlope',
		copySlope: 'Slope: {slope} (exact), decimal {decimal}',
		copySlopeUndefined: 'Slope: Undefined (vertical line)',
		copySigned: 'Signed angle: {angle}',
		copySignedEmpty: 'Signed angle: —',
		copyInclination: 'Inclination: {angle}',
		copyInclinationEmpty: 'Inclination: —',
		copySuccess: 'Copied to clipboard.',
		copyFailed: 'Copy failed — select the results manually.',
		graphThetaLabel: 'θ = {angle}',
		graphSlopeLabel: 'm = {slope}',
		graphEndpointAriaDraggable: 'Line endpoint at signed angle {angle}. Use arrow keys to change the angle.',
		graphEndpointAriaStatic: 'Line endpoint at signed angle {angle}',
		stepTitleIdentifySlope: 'Step 1: Identify the slope',
		stepIdentifySlopePercentDetail: 'The slope percentage is {percent}%, so first convert it to a decimal slope: {slope}.',
		stepIdentifySlopeDetail: 'The slope is {slope}.',
		stepIdentifySlopeResult: 'Slope = {slope}',
		stepTitleAngleFormula: 'Step 2: Write the angle formula',
		angleFormula: 'θ = arctan(m) × 180 / π',
		stepAngleFormulaDetail: 'The signed angle θ is the inverse tangent of the slope, converted from radians to degrees.',
		stepTitleSubstituteSigned: 'Step 3: Substitute and calculate the signed angle',
		stepSubstituteSignedFormula: 'θ = arctan({slope}) × 180 / π',
		stepSubstituteSignedDetail: 'For {source}, arctan({slope}) gives a signed angle of {angle}. The signed angle is negative when the slope is negative.',
		stepSubstituteSignedResult: 'Signed angle = {angle}',
		stepTitleInclination: 'Step 4: Find the inclination',
		stepInclinationNegativeDetail: 'The inclination is measured from the positive x-axis in [0°, 180°), so add 180° to the negative signed angle: {signed} + 180° = {inclination}.',
		stepInclinationPositiveDetail: 'The signed angle is already in [0°, 90°], so the inclination is the same: {inclination}.',
		stepInclinationResult: 'Inclination = {inclination}',
		sourcePercent: 'a slope percentage of {percent}% (slope {slope})',
		sourceSlope: 'a slope of {slope}',
		stepTitleIdentifyAngle: 'Step 1: Identify the angle',
		stepIdentifyAngleDetail: 'The angle is {angle}. The tangent is defined here because the angle is not 90° + k · 180°.',
		stepIdentifyAngleResult: 'Angle = {angle}',
		stepTitleSlopeFormula: 'Step 2: Write the slope formula',
		slopeFormula: 'm = tan(θ × π / 180)',
		stepSlopeFormulaDetail: 'The slope is the tangent of the angle, with the angle first converted from degrees to radians.',
		stepTitleSubstituteSlope: 'Step 3: Substitute and state the result',
		stepSubstituteSlopeFormula: 'm = tan({angle})',
		stepSubstituteSlopeDetail: 'tan({angle}) = {slope} (approximately {decimal}), so the slope is {slope}.',
		stepSubstituteSlopeResult: 'Slope = {slope}',
		stepTitleCheckConventions: 'Step 4: Check the two angle conventions',
		stepCheckDetail: 'The same line has a signed angle of {signed} and an inclination of {inclination}.',
		stepCheckResult: 'Signed angle = {signed}, Inclination = {inclination}',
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
	strings: SlopeToDegreesStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const raw = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(raw, vars);
}

/** Look a static UI label up in `strings` (EN fallback as above). */
function ui(strings: SlopeToDegreesStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

export type DegreesMode = 'slope-to-degrees' | 'degrees-to-slope' | 'percent-to-degrees';

export interface DegreesComputation {
	mode: DegreesMode;
	/** Signed angle in degrees, (-90, 90). Null when the slope is undefined. */
	signedDeg: number | null;
	/** Inclination in degrees, [0, 180). 90 when vertical. */
	inclinationDeg: number | null;
	/** Slope as a fraction. Null when undefined (vertical line). */
	slope: Fraction | null;
	/** Percent slope (percent mode only). */
	percent: Fraction | null;
	steps: Step[];
}

export type DegreesOutcome =
	| { ok: true; result: DegreesComputation }
	| { ok: false; message: string };

/** Unicode minus sign (U+2212), used in every rendered string. */
const MINUS = '−';

function display(f: Fraction): string {
	return f.toString().replace('-', MINUS);
}

/**
 * Format an angle: exact when it is (within tolerance) a 2-decimal value,
 * otherwise prefixed with ≈, e.g. "45°" or "≈ 26.57°".
 */
export function formatAngleDeg(deg: number): string {
	const rounded = Math.round(deg * 100) / 100;
	const exact = Math.abs(deg - rounded) < 1e-9;
	const text = Object.is(rounded, -0) ? '0' : String(rounded).replace('-', MINUS);
	return exact ? `${text}°` : `≈ ${text}°`;
}

export function computeDegreesFromSlope(
	m: Fraction,
	mode: 'slope-to-degrees' | 'percent-to-degrees',
	percent: Fraction | null = null,
	strings: SlopeToDegreesStrings = EN_STRINGS,
): DegreesOutcome {
	const signed = slopeToSignedAngleDeg(m);
	const inclination = slopeToInclinationDeg(m);
	const source =
		mode === 'percent-to-degrees'
			? tpl(strings, 'sourcePercent', {
					percent: String(percent ? percent.toNumber() : 0),
					slope: display(m),
				})
			: tpl(strings, 'sourceSlope', { slope: display(m) });
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepTitleIdentifySlope'),
			detail:
				mode === 'percent-to-degrees'
					? tpl(strings, 'stepIdentifySlopePercentDetail', {
							percent: String(percent ? percent.toNumber() : 0),
							slope: display(m),
						})
					: tpl(strings, 'stepIdentifySlopeDetail', { slope: display(m) }),
			result: tpl(strings, 'stepIdentifySlopeResult', { slope: display(m) }),
		},
		{
			title: tpl(strings, 'stepTitleAngleFormula'),
			formula: tpl(strings, 'angleFormula'),
			detail: tpl(strings, 'stepAngleFormulaDetail'),
			result: tpl(strings, 'angleFormula'),
		},
		{
			title: tpl(strings, 'stepTitleSubstituteSigned'),
			substitution: tpl(strings, 'stepSubstituteSignedFormula', {
				slope: display(m),
			}),
			detail: tpl(strings, 'stepSubstituteSignedDetail', {
				source,
				slope: display(m),
				angle: formatAngleDeg(signed),
			}),
			result: tpl(strings, 'stepSubstituteSignedResult', {
				angle: formatAngleDeg(signed),
			}),
		},
		{
			title: tpl(strings, 'stepTitleInclination'),
			detail:
				signed < 0
					? tpl(strings, 'stepInclinationNegativeDetail', {
							signed: formatAngleDeg(signed),
							inclination: formatAngleDeg(inclination),
						})
					: tpl(strings, 'stepInclinationPositiveDetail', {
							inclination: formatAngleDeg(inclination),
						}),
			result: tpl(strings, 'stepInclinationResult', {
				inclination: formatAngleDeg(inclination),
			}),
		},
	];
	return {
		ok: true,
		result: { mode, signedDeg: signed, inclinationDeg: inclination, slope: m, percent, steps },
	};
}

export function computeSlopeFromAngle(
	deg: number,
	strings: SlopeToDegreesStrings = EN_STRINGS,
): DegreesOutcome {
	if (isSingularAngle(deg)) {
		return {
			ok: false,
			message: tpl(strings, 'errorSingular'),
		};
	}
	const slope = angleToSlope(deg);
	if (slope === null) {
		return {
			ok: false,
			message: tpl(strings, 'errorTangentUndefined'),
		};
	}
	const signed = slopeToSignedAngleDeg(slope);
	const inclination = slopeToInclinationDeg(slope);
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepTitleIdentifyAngle'),
			detail: tpl(strings, 'stepIdentifyAngleDetail', {
				angle: formatAngleDeg(deg),
			}),
			result: tpl(strings, 'stepIdentifyAngleResult', {
				angle: formatAngleDeg(deg),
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
				angle: formatAngleDeg(deg),
			}),
			detail: tpl(strings, 'stepSubstituteSlopeDetail', {
				angle: formatAngleDeg(deg),
				slope: display(slope),
				decimal: slope.toDecimalString(5),
			}),
			result: tpl(strings, 'stepSubstituteSlopeResult', {
				slope: display(slope),
			}),
		},
		{
			title: tpl(strings, 'stepTitleCheckConventions'),
			detail: tpl(strings, 'stepCheckDetail', {
				signed: formatAngleDeg(signed),
				inclination: formatAngleDeg(inclination),
			}),
			result: tpl(strings, 'stepCheckResult', {
				signed: formatAngleDeg(signed),
				inclination: formatAngleDeg(inclination),
			}),
		},
	];
	return {
		ok: true,
		result: {
			mode: 'degrees-to-slope',
			signedDeg: signed,
			inclinationDeg: inclination,
			slope,
			percent: null,
			steps,
		},
	};
}

// ---------- DOM wiring ----------

function fmtDecimal(n: number, places = 5): string {
	const r = Math.round(n * 10 ** places) / 10 ** places;
	return (Object.is(r, -0) ? '0' : String(r)).replace('-', MINUS);
}

export function initSlopeToDegreesCalculator(
	root: HTMLElement | null,
	strings: SlopeToDegreesStrings = EN_STRINGS,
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

	const slopeEl = $<HTMLInputElement>('slope-input');
	const angleEl = $<HTMLInputElement>('angle-input');
	const percentEl = $<HTMLInputElement>('percent-input');
	const angleSlider = $<HTMLInputElement>('angle-slider');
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

	let mode: DegreesMode = 'slope-to-degrees';
	let calculated = true;
	let lastGood: DegreesComputation | null = null;

	const graphLabels: AngleGraphLabels = {
		ariaLabel: ui(strings, 'graphAriaLabel'),
		title: ui(strings, 'graphTitle'),
		description: ui(strings, 'graphDescription'),
		verticalTheta: ui(strings, 'graphVerticalTheta'),
		undefinedSlope: ui(strings, 'graphUndefinedSlope'),
		originLabel: ui(strings, 'graphOriginLabel'),
		thetaLabel: tpl(strings, 'graphThetaLabel'),
		slopeLabel: tpl(strings, 'graphSlopeLabel'),
		endpointAriaDraggable: tpl(strings, 'graphEndpointAriaDraggable'),
		endpointAriaStatic: tpl(strings, 'graphEndpointAriaStatic'),
	};
	const graph = createAngleGraph(
		graphContainer,
		{
			onAngleChange: (signedDeg: number) => {
				// Dragging the graph endpoint sets the slope from the angle.
				const outcome = computeSlopeFromAngle(signedDeg, strings);
				if (!outcome.ok) return;
				const m = outcome.result.slope as Fraction;
				if (mode === 'slope-to-degrees') {
					slopeEl.value = m.toString();
				} else if (mode === 'degrees-to-slope') {
					angleEl.value = String(Math.round(signedDeg * 10) / 10);
					angleSlider.value = String(Math.round(signedDeg * 10) / 10);
				}
				if (calculated) recompute(false);
			},
		},
		graphLabels,
	);

	function setMode(next: DegreesMode, focusTab = false): void {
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
		tab.addEventListener('click', () => setMode(tab.dataset.modeTab as DegreesMode));
		tab.addEventListener('keydown', (ev) => {
			let next: number | null = null;
			if (ev.key === 'ArrowRight') next = (i + 1) % tabs.length;
			else if (ev.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
			else if (ev.key === 'Home') next = 0;
			else if (ev.key === 'End') next = tabs.length - 1;
			if (next !== null) {
				ev.preventDefault();
				setMode(tabs[next].dataset.modeTab as DegreesMode, true);
			}
		});
	});

	type Derived =
		| { ok: true; outcome: DegreesOutcome }
		| { ok: false; message: string };

	function readNumber(
		el: HTMLInputElement,
	): { ok: true; value: Fraction } | { ok: false; message: string } {
		const parsed = parseNumber(el.value);
		if (parsed.ok) return parsed;
		return { ok: false, message: resolveMathError(errors, parsed.error) };
	}

	function derive(): Derived {
		if (mode === 'slope-to-degrees') {
			const m = readNumber(slopeEl);
			if (!m.ok) return { ok: false, message: m.message };
			return { ok: true, outcome: computeDegreesFromSlope(m.value, 'slope-to-degrees', null, strings) };
		}
		if (mode === 'degrees-to-slope') {
			const deg = readNumber(angleEl);
			if (!deg.ok) return { ok: false, message: deg.message };
			return { ok: true, outcome: computeSlopeFromAngle(deg.value.toNumber(), strings) };
		}
		const p = readNumber(percentEl);
		if (!p.ok) return { ok: false, message: p.message };
		const m = percentToSlope(p.value);
		return {
			ok: true,
			outcome: computeDegreesFromSlope(m, 'percent-to-degrees', p.value, strings),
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
		graph.render({ signedDeg: null, inclinationDeg: null, slopeLabel: null, draggable: false });
		graphDesc.textContent = tpl(strings, 'graphDescEmpty');
		lastGood = null;
	}

	function clearError(): void {
		errorEl.textContent = '';
		errorEl.hidden = true;
	}

	function renderResults(result: DegreesComputation): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		if (result.slope === null || result.signedDeg === null || result.inclinationDeg === null) {
			primaryEl.textContent = tpl(strings, 'primaryVertical');
			primarySubEl.textContent = tpl(strings, 'primarySubVertical');
			primaryNoteEl.textContent = tpl(strings, 'primaryNoteVertical');
		} else {
			primaryEl.textContent = formatAngleDeg(result.signedDeg);
			primarySubEl.textContent = tpl(strings, 'primarySub', {
				inclination: formatAngleDeg(result.inclinationDeg),
				slope: display(result.slope),
			});
			primaryNoteEl.textContent =
				result.signedDeg < 0
					? tpl(strings, 'primaryNoteNegative')
					: result.signedDeg === 0
						? tpl(strings, 'primaryNoteZero')
						: tpl(strings, 'primaryNotePositive');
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
		set(
			'res-signed',
			result.signedDeg === null ? '—' : formatAngleDeg(result.signedDeg),
		);
		set(
			'res-inclination',
			result.inclinationDeg === null ? '—' : formatAngleDeg(result.inclinationDeg),
		);
		set(
			'res-percent',
			result.percent
				? `${result.percent.toNumber()}%`
				: result.slope
					? `${fmtDecimal(result.slope.toNumber() * 100, 2)}%`
					: '—',
		);

		graph.render({
			signedDeg: result.signedDeg,
			inclinationDeg: result.inclinationDeg,
			slopeLabel: result.slope ? display(result.slope) : null,
			// Dragging has no input to update in percent mode, so it is
			// only enabled where it writes back to a slope or angle field.
			draggable: result.signedDeg !== null && result.mode !== 'percent-to-degrees',
		});
		if (result.signedDeg === null) {
			graphDesc.textContent = tpl(strings, 'graphDescVertical');
		} else {
			graphDesc.textContent = tpl(strings, 'graphDescLine', {
				slope: display(result.slope as Fraction),
				signed: formatAngleDeg(result.signedDeg),
				inclination: formatAngleDeg(result.inclinationDeg as number),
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
		if (!derived.outcome.ok) {
			showError(derived.outcome.message);
			return;
		}
		lastGood = derived.outcome.result;
		renderResults(lastGood);
		renderSteps(lastGood.steps);
		if (announce) {
			statusEl.textContent =
				lastGood.signedDeg === null
					? tpl(strings, 'statusVertical')
					: tpl(strings, 'statusResult', {
							signed: formatAngleDeg(lastGood.signedDeg),
							inclination: formatAngleDeg(lastGood.inclinationDeg as number),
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
		for (const el of [slopeEl, angleEl, percentEl]) el.value = '';
		angleSlider.value = '45';
		clearError();
		contentEl.hidden = true;
		emptyEl.hidden = false;
		emptyEl.textContent = ui(strings, 'resultEmptyInitial');
		stepsEmpty.hidden = false;
		stepsList.innerHTML = '';
		stepsList.hidden = true;
		statusEl.textContent = tpl(strings, 'statusReset');
		graph.render({ signedDeg: null, inclinationDeg: null, slopeLabel: null, draggable: false });
		graphDesc.textContent = tpl(strings, 'graphDescEmpty');
	});

	function loadExample(nextMode: DegreesMode, values: Record<string, string>): void {
		setMode(nextMode);
		if (values.slope !== undefined) slopeEl.value = values.slope;
		if (values.angle !== undefined) {
			angleEl.value = values.angle;
			angleSlider.value = values.angle;
		}
		if (values.percent !== undefined) percentEl.value = values.percent;
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	tryBtn.addEventListener('click', () => loadExample('slope-to-degrees', { slope: '1' }));

	document.addEventListener('click', (ev) => {
		const btn = (ev.target as HTMLElement).closest('[data-try-example]');
		if (!btn) return;
		const el = btn as HTMLElement;
		const nextMode = (el.dataset.mode ?? 'slope-to-degrees') as DegreesMode;
		loadExample(nextMode, {
			slope: el.dataset.slope ?? '',
			angle: el.dataset.angle ?? '',
			percent: el.dataset.percent ?? '',
		});
	});

	angleSlider.addEventListener('input', () => {
		// The slider sets the angle for Degrees→Slope mode.
		if (mode !== 'degrees-to-slope') {
			setMode('degrees-to-slope');
		}
		angleEl.value = angleSlider.value;
		if (calculated) recompute(false);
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
			r.signedDeg === null
				? tpl(strings, 'copySignedEmpty')
				: tpl(strings, 'copySigned', { angle: formatAngleDeg(r.signedDeg) }),
			r.inclinationDeg === null
				? tpl(strings, 'copyInclinationEmpty')
				: tpl(strings, 'copyInclination', {
						angle: formatAngleDeg(r.inclinationDeg),
					}),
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

	const liveInputs = [slopeEl, angleEl, percentEl];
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
