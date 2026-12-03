/**
 * slopeCalculator.ts — homepage calculator wiring (single shared state).
 *
 * Design: the canonical state is always ONE pair of points. Every mode is
 * a view over those points:
 *  - Two Points / Graph: the points directly.
 *  - Equation: an equation parsed into two points (and re-formatted from
 *    the points when they change, e.g. by dragging).
 *  - Rise & Run: rise = y2 − y1, run = x2 − x1, anchored at (0, 0).
 *  - Table: the selected pair of table rows.
 * The math engine (src/lib/math) is the only place calculations happen.
 * Results, graph, steps and copied text are all rendered from the same
 * validated calculation — never from stale or independent state.
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STRINGS below ({ui} = static labels, {templates} = strings with
 * {placeholders} filled from structured data). initSlopeCalculator()
 * takes `strings = EN_STRINGS` as an optional last parameter, plus an
 * `errors` catalogue (default {} = English fallback); callers that
 * pass nothing get byte-identical English output. A translated
 * strings object comes from the page's home/en.json `calculator` key
 * (same shape) — see src/i18n/README.md.
 * Step templates live in EN_STEP_STRINGS (src/lib/math/steps.ts) and
 * are spread into EN_STRINGS.templates so the dump script carries
 * them into the page JSON. Parse / equation errors come from
 * src/lib/math and are rendered through the shared-errors catalogue
 * (resolveMathError); the slope classification is looked up from
 * `strings` by kind instead of using slope.classification, because
 * that string lives in the shared math engine and stays English.
 */
import {
	Fraction,
	parseEquation,
	parseNumber,
	lineFromPoints,
	parsedEquationToLine,
	slopeFromPoints,
	slopeSteps,
	EN_STEP_STRINGS,
	formatPoint,
	formatPercent,
	type LineEquation,
	type Point,
	type SlopeKind,
	type SlopeResult,
	type Step,
} from '../math/index.js';
import {
	createSlopeGraph,
	type GraphState,
	type SlopeGraphLabels,
} from '../graphing/slopeGraph.js';
import type { CalculatorStrings } from '../../i18n/content.js';
import {
	resolveMathError,
	type SharedErrors,
} from '../../i18n/errorMessages.js';

/** Strings type for this calculator: the shared CalculatorStrings shape. */
export type SlopeStrings = CalculatorStrings;

/**
 * All user-facing strings this calculator produces, in English.
 * `ui` = static labels (no placeholders). `templates` = strings with
 * {placeholders}, filled from structured data at render time.
 * Placeholder names must never be renamed by translators — the code
 * fills them by name. Step templates come from EN_STEP_STRINGS
 * (src/lib/math/steps.ts) and are spread in below. This object is
 * pasted verbatim into src/i18n/pages/home/en.json (`calculator`
 * key) via `node --experimental-strip-types
 * scripts/dump-calc-strings.mjs slopeCalculator`; never hand-copy it.
 */
export const EN_STRINGS: SlopeStrings = {
	ui: {
		calculatorHeading: 'Slope calculator',
		modeLabel: 'Calculator mode',
		modeTwoPoints: 'Two Points',
		modeEquation: 'Equation',
		modeRiseRun: 'Rise & Run',
		modeGraph: 'Graph',
		modeTable: 'Table',
		graphModeHint:
			'Tip: drag the points on the graph, or click the graph to move the nearest point. The coordinates below update automatically.',
		pointALegend: 'Point A',
		pointBLegend: 'Point B',
		x1Label: 'X₁',
		y1Label: 'Y₁',
		x2Label: 'X₂',
		y2Label: 'Y₂',
		inputHintPoints: 'Enter a number, decimal, or fraction.',
		equationLabel: 'Linear equation',
		equationHint:
			'Enter an equation such as y = 2x + 1, y = −1/2x + 3, 2x + 4y = 12, or x = 4.',
		riseLabel: 'Rise (vertical change)',
		runLabel: 'Run (horizontal change)',
		tableHint:
			'Enter coordinate pairs in the table, then choose which two rows to use as Point A and Point B.',
		tableHeaderA: 'Point A',
		tableHeaderB: 'Point B',
		tableHeaderX: 'X',
		tableHeaderY: 'Y',
		tableRemoveHeader: 'Remove row',
		addRowButton: 'Add row',
		calculateButton: 'Calculate Slope',
		resetButton: 'Reset',
		tryExampleButton: 'Try an Example',
		resultsHeading: 'Result',
		resultEmptyInitial: 'Enter the coordinates of two points to calculate the slope.',
		resultLabel: 'Slope',
		primaryUndefined: 'Undefined',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		zoomInButton: 'Zoom in',
		zoomOutButton: 'Zoom out',
		graphResetButton: 'Reset graph',
		detailsSummary: 'Detailed results',
		detailExactSlope: 'Exact slope',
		detailDecimalSlope: 'Decimal slope',
		detailClassification: 'Classification',
		detailRise: 'Rise',
		detailRun: 'Run',
		detailLineEquation: 'Line equation',
		detailYIntercept: 'Y-intercept',
		detailXIntercept: 'X-intercept',
		detailSlopePercentage: 'Slope percentage',
		detailSignedAngle: 'Signed slope angle',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you calculate the slope.',
		classificationPositive: 'Positive slope',
		classificationNegative: 'Negative slope',
		classificationZero: 'Zero slope',
		classificationUndefined: 'Undefined slope',
		classificationIdentical: 'No unique line',
		graphTitle: 'Slope graph',
		graphDescription:
			'Interactive graph showing the line through the two points. Drag a point to change it, or use the arrow keys when a point is focused.',
		graphAriaLabel: 'Interactive coordinate graph',
		graphUndefinedSlopeLabel: 'Undefined slope',
		graphEmptyText: 'Enter two points to draw the line.',
	},
	templates: {
		...EN_STEP_STRINGS,
		primaryDecimalExact: 'Decimal approximation: {decimal}',
		primaryDecimalApprox: 'Decimal approximation: ≈ {decimal}',
		primaryNotePositive: 'Positive slope — the line rises from left to right.',
		primaryNoteNegative: 'Negative slope — the line falls from left to right.',
		primaryNoteZero: 'Zero slope — the line is horizontal.',
		primaryNoteUndefined:
			'Undefined slope — the line is vertical. The slope is undefined because the horizontal change is zero.',
		primaryNoteIdentical:
			'The points are identical, so they do not determine a unique line.',
		errorEmpty: 'Check the inputs above — the slope cannot be calculated yet.',
		errorDegenerateAll:
			'This equation is satisfied by every point, so it does not determine a unique straight line.',
		errorDegenerateNone:
			'This equation has no solution, so it does not represent a straight line.',
		errorNoUniqueLine: 'This equation does not represent a unique straight line.',
		errorChooseTwoRows: 'Choose two table rows to calculate the slope.',
		graphDescEmpty: 'No graph is shown yet. Enter valid values to draw the line.',
		graphDescIdentical: 'Both points are {pointA}, so no unique line can be drawn.',
		graphDescUndefined:
			'Graph of the vertical line through {pointA} and {pointB}. The slope is undefined.',
		graphDescLine:
			'Graph of the line through {pointA} and {pointB}. The line {direction} with a slope of {slope}.',
		directionPositive: 'rises from left to right',
		directionNegative: 'falls from left to right',
		directionZero: 'is horizontal',
		graphRunLabel: 'Run: {run}',
		graphRiseLabel: 'Rise: {rise}',
		graphPointAriaDraggable: 'Point {point} at ({x}, {y}). Use arrow keys to move it.',
		graphPointAriaStatic: 'Point {point} at ({x}, {y})',
		statusIdentical: 'No unique line: the points are identical.',
		statusUndefined: 'Slope is undefined. The line is vertical.',
		statusResult: 'Slope is {slope}. {classification}.',
		statusReset: 'Calculator reset. Enter values to calculate the slope.',
		copyTitle: 'Slope Calculator — CalculatorSlope',
		copyPoints: 'Points: A {pointA}, B {pointB}',
		copySlope: 'Slope: {slope} (exact), decimal {decimal}',
		copySlopeClassification: 'Slope: {classification}',
		copyClassification: 'Classification: {classification}',
		copyRiseRun: 'Rise: {rise}, Run: {run}',
		copyEquation: 'Equation: {equation}',
		copyEquationEmpty: 'Equation: —',
		copyYIntercept: 'Y-intercept: {value}',
		copyXIntercept: 'X-intercept: {value}',
		copyPercent: 'Slope percentage: {value}',
		copyAngle: 'Signed slope angle: {value}',
		copySuccess: 'Copied to clipboard.',
		copyFailed: 'Copy failed — select the results manually.',
		tableRowAAria: 'Use row {row} as Point A',
		tableRowBAria: 'Use row {row} as Point B',
		tableRowXAria: 'Row {row} X value',
		tableRowYAria: 'Row {row} Y value',
		tableRemoveAria: 'Remove row {row}',
		tableRemoveButton: 'Remove',
		intervalSlope: 'Rows {a} → {b}: slope {slope}',
		intervalSlopeEmpty: 'Rows {a} → {b}: —',
		intervalSlopesPrefix: 'Interval slopes — {intervals}',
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
	strings: SlopeStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const raw = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(raw, vars);
}

/** Look a static UI label up in `strings` (EN fallback as above). */
function ui(strings: SlopeStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

/** Classification text for a slope kind, from `strings`. The math
 *  engine's slope.classification is English-only and shared by every
 *  calculator, so this calculator looks the words up here instead. */
function classify(strings: SlopeStrings, kind: SlopeKind): string {
	switch (kind) {
		case 'positive':
			return ui(strings, 'classificationPositive');
		case 'negative':
			return ui(strings, 'classificationNegative');
		case 'zero':
			return ui(strings, 'classificationZero');
		case 'undefined':
			return ui(strings, 'classificationUndefined');
		case 'identical':
			return ui(strings, 'classificationIdentical');
	}
}

type Mode = 'two-points' | 'equation' | 'rise-run' | 'graph' | 'table';

interface TableRow {
	x: string;
	y: string;
}

const EXAMPLE_A: Point = {
	x: new Fraction(2),
	y: new Fraction(3),
};
const EXAMPLE_B: Point = {
	x: new Fraction(6),
	y: new Fraction(11),
};

function fmt(n: number): string {
	const r = Math.round(n * 100) / 100;
	return Object.is(r, -0) ? '0' : String(r);
}

function formatAngle(deg: number): string {
	const r = Math.round(deg * 100) / 100;
	return `${Object.is(r, -0) ? '0' : r}°`;
}

function fractionFromNumber(n: number): Fraction {
	return Fraction.fromDecimalString(String(Math.round(n * 100) / 100));
}

export function initSlopeCalculator(
	root: HTMLElement | null,
	strings: SlopeStrings = EN_STRINGS,
	/** Shared-errors catalogue for this locale. Defaults to {} — with
	 *  no catalogue every math error renders its own English message
	 *  (resolveMathError falls back to it). The component always
	 *  passes the locale catalogue (EN_ERRORS in English). */
	errors: SharedErrors = {},
): void {
	if (!root) return;
	// Narrowed copy for nested closures (TS does not preserve parameter
	// narrowing inside function declarations).
	const rootEl: HTMLElement = root;

	// ---------- DOM ----------
	const $ = <T extends HTMLElement>(id: string): T =>
		root.querySelector(`#${id}`) as T;
	const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-mode-tab]')];
	const panels: Record<string, HTMLElement> = {};
	for (const el of root.querySelectorAll<HTMLElement>('[data-mode-panel]')) {
		const key = el.dataset.modePanel as string;
		panels[key] = el;
	}
	// Graph mode shares the points panel.
	panels['graph'] = panels['two-points'];

	const x1El = $<HTMLInputElement>('x1');
	const y1El = $<HTMLInputElement>('y1');
	const x2El = $<HTMLInputElement>('x2');
	const y2El = $<HTMLInputElement>('y2');
	const equationEl = $<HTMLInputElement>('equation-input');
	const riseEl = $<HTMLInputElement>('rise-input');
	const runEl = $<HTMLInputElement>('run-input');
	const graphHint = $<HTMLParagraphElement>('graph-mode-hint');
	const calcBtn = $<HTMLButtonElement>('calculate-btn');
	const resetBtn = $<HTMLButtonElement>('reset-btn');
	const tryBtn = $<HTMLButtonElement>('try-example-btn');
	const errorEl = $('calc-error');
	const statusEl = $('result-status');
	const emptyEl = $('result-empty');
	const contentEl = $('result-content');
	const primarySlopeEl = $('primary-slope');
	const primaryDecimalEl = $('primary-decimal');
	const primaryNoteEl = $('primary-note');
	const copyBtn = $<HTMLButtonElement>('copy-btn');
	const copyFeedback = $('copy-feedback');
	const graphContainer = $('graph-container');
	const graphDesc = $('graph-desc');
	const stepsList = $('steps-list');
	const stepsEmpty = $('steps-empty');
	const tableBody = $('table-body');
	const addRowBtn = $<HTMLButtonElement>('add-row');
	const intervalEl = $('interval-slopes');

	// ---------- State ----------
	let mode: Mode = 'two-points';
	let calculated = true; // initial example is calculated on load
	let lastGood: {
		points: [Point, Point];
		slope: SlopeResult;
		line: LineEquation | null;
		steps: Step[];
	} | null = null;
	let tableRows: TableRow[] = [
		{ x: '1', y: '3' },
		{ x: '3', y: '7' },
		{ x: '5', y: '11' },
	];
	let selA = 0;
	let selB = 1;

	const graphLabels: SlopeGraphLabels = {
		title: ui(strings, 'graphTitle'),
		description: ui(strings, 'graphDescription'),
		ariaLabel: ui(strings, 'graphAriaLabel'),
		runLabel: tpl(strings, 'graphRunLabel'),
		riseLabel: tpl(strings, 'graphRiseLabel'),
		undefinedSlopeLabel: ui(strings, 'graphUndefinedSlopeLabel'),
		emptyText: ui(strings, 'graphEmptyText'),
		pointAriaDraggable: tpl(strings, 'graphPointAriaDraggable'),
		pointAriaStatic: tpl(strings, 'graphPointAriaStatic'),
	};
	const graph = createSlopeGraph(graphContainer, {
		onPointChange: (index, p) => {
			const point: Point = {
				x: fractionFromNumber(p.x),
				y: fractionFromNumber(p.y),
			};
			applyPoints(index, point);
			if (calculated) recompute(false);
		},
		onPointPlace: (p) => {
			if (!lastGood) return;
			const [a, b] = lastGood.points;
			const da = Math.hypot(p.x - a.x.toNumber(), p.y - a.y.toNumber());
			const db = Math.hypot(p.x - b.x.toNumber(), p.y - b.y.toNumber());
			const index = da <= db ? 0 : 1;
			applyPoints(index as 0 | 1, {
				x: fractionFromNumber(p.x),
				y: fractionFromNumber(p.y),
			});
			if (calculated) recompute(false);
		},
	}, graphLabels);

	// ---------- Mode handling ----------
	function setMode(next: Mode, focusTab = false): void {
		// Sync the new mode's inputs from the current canonical points first.
		if (lastGood) {
			const [a, b] = lastGood.points;
			if (next === 'equation') {
				const line = lineFromPoints(a, b);
				equationEl.value = line ? (line.slopeIntercept ?? line.standard) : '';
			} else if (next === 'rise-run') {
				riseEl.value = lastGood.slope.rise.toString();
				runEl.value = lastGood.slope.run.toString();
			} else if (next === 'table') {
				// Third row continues the same line: B + (B − A).
				const c: Point = {
					x: b.x.add(b.x.sub(a.x)),
					y: b.y.add(b.y.sub(a.y)),
				};
				tableRows = [
					{ x: a.x.toString(), y: a.y.toString() },
					{ x: b.x.toString(), y: b.y.toString() },
					{ x: c.x.toString(), y: c.y.toString() },
				];
				selA = 0;
				selB = 1;
				renderTable();
			}
		}
		mode = next;
		for (const tab of tabs) {
			const active = tab.dataset.modeTab === next;
			tab.setAttribute('aria-selected', String(active));
			tab.tabIndex = active ? 0 : -1;
			if (active && focusTab) tab.focus();
		}
		// Graph mode shares the two-points panel; 'graph' is only an alias.
		const visiblePanel = next === 'graph' ? 'two-points' : next;
		for (const [key, panel] of Object.entries(panels)) {
			if (key === 'graph') continue;
			panel.hidden = key !== visiblePanel;
		}
		graphHint.hidden = next !== 'graph';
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

	// ---------- Point derivation per mode ----------
	type Derived =
		| { ok: true; points: [Point, Point] }
		| { ok: false; message: string };

	function readCoord(
		el: HTMLInputElement,
	): { ok: true; value: Fraction } | { ok: false; message: string } {
		const parsed = parseNumber(el.value);
		if (parsed.ok) return parsed;
		return { ok: false, message: resolveMathError(errors, parsed.error) };
	}

	function derivePoints(): Derived {
		if (mode === 'two-points' || mode === 'graph') {
			const x1 = readCoord(x1El);
			const y1 = readCoord(y1El);
			const x2 = readCoord(x2El);
			const y2 = readCoord(y2El);
			for (const r of [x1, y1, x2, y2]) {
				if (!r.ok) return { ok: false, message: r.message };
			}
			return {
				ok: true,
				points: [
					{ x: (x1 as { value: Fraction }).value, y: (y1 as { value: Fraction }).value },
					{ x: (x2 as { value: Fraction }).value, y: (y2 as { value: Fraction }).value },
				],
			};
		}
		if (mode === 'equation') {
			const parsed = parseEquation(equationEl.value);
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
			if (eq.kind === 'vertical') {
				return {
					ok: true,
					points: [
						{ x: eq.x, y: new Fraction(0) },
						{ x: eq.x, y: new Fraction(1) },
					],
				};
			}
			const m = line.slope as Fraction;
			const b = line.yIntercept as Fraction;
			return {
				ok: true,
				points: [
					{ x: new Fraction(0), y: b },
					{ x: new Fraction(1), y: m.add(b) },
				],
			};
		}
		if (mode === 'rise-run') {
			const rise = readCoord(riseEl);
			const run = readCoord(runEl);
			if (!rise.ok) return { ok: false, message: rise.message };
			if (!run.ok) return { ok: false, message: run.message };
			const r = (rise as { value: Fraction }).value;
			const u = (run as { value: Fraction }).value;
			return {
				ok: true,
				points: [
					{ x: new Fraction(0), y: new Fraction(0) },
					{ x: u, y: r },
				],
			};
		}
		// table mode
		const a = tableRows[selA];
		const b = tableRows[selB];
		if (!a || !b) {
			return { ok: false, message: tpl(strings, 'errorChooseTwoRows') };
		}
		const ax = parseNumber(a.x);
		const ay = parseNumber(a.y);
		const bx = parseNumber(b.x);
		const by = parseNumber(b.y);
		for (const r of [ax, ay, bx, by]) {
			if (!r.ok) return { ok: false, message: resolveMathError(errors, r.error) };
		}
		return {
			ok: true,
			points: [
				{ x: (ax as { value: Fraction }).value, y: (ay as { value: Fraction }).value },
				{ x: (bx as { value: Fraction }).value, y: (by as { value: Fraction }).value },
			],
		};
	}

	/** Write canonical points back into the current mode's inputs. */
	function applyPoints(index: 0 | 1, point: Point): void {
		if (mode === 'two-points' || mode === 'graph') {
			if (index === 0) {
				x1El.value = point.x.toString();
				y1El.value = point.y.toString();
			} else {
				x2El.value = point.x.toString();
				y2El.value = point.y.toString();
			}
			return;
		}
		if (mode === 'equation') {
			// Recompute the line from the current points (with this one replaced).
			const current = derivePoints();
			if (!current.ok) return;
			const pts: [Point, Point] = [current.points[0], current.points[1]];
			pts[index] = point;
			const line = lineFromPoints(pts[0], pts[1]);
			if (line) equationEl.value = line.slopeIntercept ?? line.standard;
			return;
		}
		if (mode === 'rise-run') {
			const current = derivePoints();
			if (!current.ok) return;
			const pts: [Point, Point] = [current.points[0], current.points[1]];
			pts[index] = point;
			riseEl.value = pts[1].y.sub(pts[0].y).toString();
			runEl.value = pts[1].x.sub(pts[0].x).toString();
			return;
		}
		// table mode: update the selected row.
		const rowIndex = index === 0 ? selA : selB;
		tableRows[rowIndex] = {
			x: point.x.toString(),
			y: point.y.toString(),
		};
		renderTable();
	}

	// ---------- Rendering ----------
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
		slope: SlopeResult,
	): void {
		const kind: GraphState['kind'] =
			slope.kind === 'undefined'
				? 'vertical'
				: slope.kind === 'zero'
					? 'horizontal'
					: slope.kind === 'identical'
						? 'none'
						: 'line';
		graph.render({
			points:
				slope.kind === 'identical'
					? null
					: [
							{ x: points[0].x.toNumber(), y: points[0].y.toNumber() },
							{ x: points[1].x.toNumber(), y: points[1].y.toNumber() },
						],
			kind,
			slopeLabel: slope.slope ? slope.slope.toString() : null,
			rise: slope.kind !== 'identical' ? slope.rise.toNumber() : null,
			run: slope.kind !== 'identical' ? slope.run.toNumber() : null,
			draggable: slope.kind !== 'identical',
			clickToPlace: mode === 'graph',
		});
	}

	function renderResults(
		points: [Point, Point],
		slope: SlopeResult,
		line: LineEquation | null,
	): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		if (slope.kind === 'identical') {
			primarySlopeEl.textContent = ui(strings, 'classificationIdentical');
			primaryDecimalEl.hidden = true;
			primaryNoteEl.textContent = tpl(strings, 'primaryNoteIdentical');
		} else if (slope.kind === 'undefined') {
			primarySlopeEl.textContent = ui(strings, 'primaryUndefined');
			primaryDecimalEl.hidden = true;
			primaryNoteEl.textContent = tpl(strings, 'primaryNoteUndefined');
		} else {
			const exact = (slope.slope as Fraction).toString();
			primarySlopeEl.textContent = exact;
			primaryDecimalEl.hidden = false;
			const dec = slope.decimal as number;
			primaryDecimalEl.textContent =
				Number.isInteger(dec) && (slope.slope as Fraction).isInteger()
					? tpl(strings, 'primaryDecimalExact', { decimal: fmt(dec) })
					: tpl(strings, 'primaryDecimalApprox', { decimal: fmt(dec) });
			primaryNoteEl.textContent =
				slope.kind === 'positive'
					? tpl(strings, 'primaryNotePositive')
					: slope.kind === 'negative'
						? tpl(strings, 'primaryNoteNegative')
						: tpl(strings, 'primaryNoteZero');
		}

		const set = (id: string, value: string) => {
			const el = rootEl.querySelector(`#${id}`);
			if (el) el.textContent = value;
		};
		set('res-fraction', slope.slope ? slope.slope.toString() : '—');
		set(
			'res-decimal',
			slope.decimal === null ? '—' : fmt(slope.decimal),
		);
		set('res-classification', classify(strings, slope.kind));
		set('res-rise', slope.rise.toString());
		set('res-run', slope.run.toString());
		set(
			'res-equation',
			line ? (line.slopeIntercept ?? line.standard) : '—',
		);
		set(
			'res-y-intercept',
			line && line.yIntercept ? line.yIntercept.toString() : '—',
		);
		if (line && line.xIntercept) {
			set('res-x-intercept', line.xIntercept.toString());
		} else if (
			line &&
			slope.kind === 'zero' &&
			line.yIntercept &&
			line.yIntercept.isZero()
		) {
			set('res-x-intercept', 'Every point on the line');
		} else {
			set('res-x-intercept', '—');
		}
		set(
			'res-percent',
			slope.percent === null ? '—' : formatPercent(slope.percent),
		);
		set(
			'res-angle',
			slope.signedAngleDeg === null
				? '—'
				: formatAngle(slope.signedAngleDeg),
		);

		const [a, b] = points;
		if (slope.kind === 'identical') {
			graphDesc.textContent = tpl(strings, 'graphDescIdentical', {
				pointA: formatPoint(a),
			});
		} else if (slope.kind === 'undefined') {
			graphDesc.textContent = tpl(strings, 'graphDescUndefined', {
				pointA: formatPoint(a),
				pointB: formatPoint(b),
			});
		} else {
			graphDesc.textContent = tpl(strings, 'graphDescLine', {
				pointA: formatPoint(a),
				pointB: formatPoint(b),
				direction:
					slope.kind === 'positive'
						? tpl(strings, 'directionPositive')
						: slope.kind === 'negative'
							? tpl(strings, 'directionNegative')
							: tpl(strings, 'directionZero'),
				slope: slope.slope?.toString() ?? '0',
			});
		}
	}

	function renderSteps(points: [Point, Point], steps: Step[]): void {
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
		const derived = derivePoints();
		if (!derived.ok) {
			showError(derived.message);
			return;
		}
		const [a, b] = derived.points;
		const slope = slopeFromPoints(a, b);
		const line = lineFromPoints(a, b);
		const steps = slopeSteps(a, b, strings.templates);
		lastGood = { points: [a, b], slope, line, steps };
		renderResults([a, b], slope, line);
		renderGraphState([a, b], slope);
		renderSteps([a, b], steps);
		if (announce) {
			statusEl.textContent =
				slope.kind === 'identical'
					? tpl(strings, 'statusIdentical')
					: slope.kind === 'undefined'
						? tpl(strings, 'statusUndefined')
						: tpl(strings, 'statusResult', {
								slope: slope.slope?.toString() ?? '',
								classification: classify(strings, slope.kind),
							});
		}
	}

	// ---------- Table rendering ----------
	function renderTable(): void {
		tableBody.innerHTML = '';
		tableRows.forEach((row, i) => {
			const tr = document.createElement('tr');
			const tdA = document.createElement('td');
			const radioA = document.createElement('input');
			radioA.type = 'radio';
			radioA.name = 'sel-a';
			radioA.checked = i === selA;
			radioA.setAttribute('aria-label', tpl(strings, 'tableRowAAria', { row: String(i + 1) }));
			radioA.addEventListener('change', () => {
				selA = i;
				if (selA === selB) selB = selA === 0 ? 1 : 0;
				renderTable();
				if (calculated) recompute(false);
			});
			tdA.appendChild(radioA);
			const tdB = document.createElement('td');
			const radioB = document.createElement('input');
			radioB.type = 'radio';
			radioB.name = 'sel-b';
			radioB.checked = i === selB;
			radioB.setAttribute('aria-label', tpl(strings, 'tableRowBAria', { row: String(i + 1) }));
			radioB.addEventListener('change', () => {
				selB = i;
				if (selB === selA) selA = selB === 0 ? 1 : 0;
				renderTable();
				if (calculated) recompute(false);
			});
			tdB.appendChild(radioB);
			const tdX = document.createElement('td');
			const xInput = document.createElement('input');
			xInput.type = 'text';
			xInput.inputMode = 'decimal';
			xInput.value = row.x;
			xInput.setAttribute('aria-label', tpl(strings, 'tableRowXAria', { row: String(i + 1) }));
			xInput.addEventListener('input', () => {
				tableRows[i].x = xInput.value;
				if (calculated) recompute(false);
				renderIntervals();
			});
			tdX.appendChild(xInput);
			const tdY = document.createElement('td');
			const yInput = document.createElement('input');
			yInput.type = 'text';
			yInput.inputMode = 'decimal';
			yInput.value = row.y;
			yInput.setAttribute('aria-label', tpl(strings, 'tableRowYAria', { row: String(i + 1) }));
			yInput.addEventListener('input', () => {
				tableRows[i].y = yInput.value;
				if (calculated) recompute(false);
				renderIntervals();
			});
			tdY.appendChild(yInput);
			const tdRemove = document.createElement('td');
			const removeBtn = document.createElement('button');
			removeBtn.type = 'button';
			removeBtn.className = 'btn btn-ghost';
			removeBtn.textContent = tpl(strings, 'tableRemoveButton');
			removeBtn.disabled = tableRows.length <= 2;
			removeBtn.setAttribute('aria-label', tpl(strings, 'tableRemoveAria', { row: String(i + 1) }));
			removeBtn.addEventListener('click', () => {
				tableRows.splice(i, 1);
				if (selA >= tableRows.length) selA = 0;
				if (selB >= tableRows.length) selB = 1;
				if (selA === selB) selB = selA === 0 ? 1 : 0;
				renderTable();
				if (calculated) recompute(false);
			});
			tdRemove.appendChild(removeBtn);
			tr.append(tdA, tdB, tdX, tdY, tdRemove);
			tableBody.appendChild(tr);
		});
		renderIntervals();
	}

	function renderIntervals(): void {
		const parts: string[] = [];
		for (let i = 0; i + 1 < tableRows.length; i++) {
			const x1 = parseNumber(tableRows[i].x);
			const y1 = parseNumber(tableRows[i].y);
			const x2 = parseNumber(tableRows[i + 1].x);
			const y2 = parseNumber(tableRows[i + 1].y);
			if (!x1.ok || !y1.ok || !x2.ok || !y2.ok) {
				parts.push(tpl(strings, 'intervalSlopeEmpty', { a: String(i + 1), b: String(i + 2) }));
				continue;
			}
			const s = slopeFromPoints(
				{ x: x1.value, y: y1.value },
				{ x: x2.value, y: y2.value },
			);
			parts.push(
				tpl(strings, 'intervalSlope', {
					a: String(i + 1),
					b: String(i + 2),
					slope: s.slope ? s.slope.toString() : classify(strings, s.kind),
				}),
			);
		}
		intervalEl.textContent =
			parts.length > 0 ? tpl(strings, 'intervalSlopesPrefix', { intervals: parts.join(' · ') }) : '';
	}

	addRowBtn.addEventListener('click', () => {
		tableRows.push({ x: '', y: '' });
		renderTable();
	});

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
		equationEl.value = '';
		riseEl.value = '';
		runEl.value = '';
		tableRows = [
			{ x: '', y: '' },
			{ x: '', y: '' },
			{ x: '', y: '' },
		];
		selA = 0;
		selB = 1;
		renderTable();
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
		loadExample(EXAMPLE_A, EXAMPLE_B);
	});

	function loadExample(a: Point, b: Point): void {
		setMode('two-points');
		x1El.value = a.x.toString();
		y1El.value = a.y.toString();
		x2El.value = b.x.toString();
		y2El.value = b.y.toString();
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	// "Try This Example" buttons on worked-example cards (anywhere on page).
	document.addEventListener('click', (ev) => {
		const btn = (ev.target as HTMLElement).closest('[data-try-example]');
		if (!btn) return;
		const el = btn as HTMLElement;
		const x1 = parseNumber(el.dataset.x1 ?? '');
		const y1 = parseNumber(el.dataset.y1 ?? '');
		const x2 = parseNumber(el.dataset.x2 ?? '');
		const y2 = parseNumber(el.dataset.y2 ?? '');
		if (!x1.ok || !y1.ok || !x2.ok || !y2.ok) return;
		loadExample(
			{ x: x1.value, y: y1.value },
			{ x: x2.value, y: y2.value },
		);
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const { points, slope, line } = lastGood;
		const [a, b] = points;
		const lines = [
			tpl(strings, 'copyTitle'),
			tpl(strings, 'copyPoints', { pointA: formatPoint(a), pointB: formatPoint(b) }),
			slope.slope
				? tpl(strings, 'copySlope', {
						slope: slope.slope.toString(),
						decimal: fmt(slope.decimal as number),
					})
				: tpl(strings, 'copySlopeClassification', {
						classification: classify(strings, slope.kind),
					}),
			tpl(strings, 'copyClassification', { classification: classify(strings, slope.kind) }),
			tpl(strings, 'copyRiseRun', {
				rise: slope.rise.toString(),
				run: slope.run.toString(),
			}),
			line
				? tpl(strings, 'copyEquation', {
						equation: line.slopeIntercept ?? line.standard,
					})
				: tpl(strings, 'copyEquationEmpty'),
			tpl(strings, 'copyYIntercept', {
				value: line?.yIntercept ? line.yIntercept.toString() : '—',
			}),
			tpl(strings, 'copyXIntercept', {
				value: line?.xIntercept ? line.xIntercept.toString() : '—',
			}),
			tpl(strings, 'copyPercent', {
				value: slope.percent === null ? '—' : formatPercent(slope.percent),
			}),
			tpl(strings, 'copyAngle', {
				value: slope.signedAngleDeg === null ? '—' : formatAngle(slope.signedAngleDeg),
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

	// ---------- Live input ----------
	const liveInputs = [x1El, y1El, x2El, y2El, equationEl, riseEl, runEl];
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
	renderTable();
	recompute(false);
}
