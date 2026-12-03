/**
 * tableGraphCalculator.ts — slope-from-table calculator wiring (P02).
 *
 * The canonical state is ONE table of points (X/Y rows). Everything —
 * interval slopes, collinearity, the selected-pair slope, the line
 * equation, the graph, the steps and the copied text — is rendered from
 * the same validated view model built by buildTableViewModel(), which
 * the math engine (src/lib/math/table.ts) supplies. The graph never
 * draws a single exact line through non-collinear points.
 *
 * Pure, DOM-free exports (parseTableRows, buildTableViewModel,
 * tableSteps) are unit-tested in tests/unit/tableGraph.test.ts;
 * initTableGraphCalculator() wires them to the page.
 */
import {
	Fraction,
	analyzeTable,
	formatPoint,
	intervalSlopes,
	lineFromPoints,
	parseNumber,
	slopeFromPoints,
	type LineEquation,
	type Point,
	type SlopeResult,
	type Step,
	type TableAnalysis,
} from '../math/index.js';
import {
	createTableGraph,
	type TableGraphKind,
	type TableGraphLabels,
	type TableGraphState,
} from '../graphing/tableGraph.js';
import type { CalculatorStrings } from '../../i18n/content.js';
import {
	resolveMathError,
	type SharedErrors,
} from '../../i18n/errorMessages.js';

/**
 * User-facing strings for the slope-from-table calculator. `ui` holds
 * static labels; `templates` holds strings with `{placeholder}` slots.
 * `EN_STRINGS` is the English default: `compute*` / `init` take
 * `strings = EN_STRINGS` as an optional last parameter, so existing
 * callers that pass nothing get byte-identical English output.
 * Parse errors from `src/lib/math` (parseNumber) pass through English
 * (known i18n gap — shared math is owned by Phase 2A); only the
 * row wrapper ('Row {n} (X): {error}') is templated here.
 */
export type TableGraphCalculatorStrings = CalculatorStrings;

export const EN_STRINGS: TableGraphCalculatorStrings = {
	ui: {
		heading: 'Slope from table calculator',
		modeTabsLabel: 'Calculator mode',
		tableTab: 'Table input',
		graphTab: 'Graph input',
		tableHint:
			'Enter coordinate pairs in the table, then choose which two rows to use as Point A and Point B. The calculator shows the slope between each pair of consecutive rows.',
		removeRowHidden: 'Remove row',
		addRow: 'Add row',
		graphHint:
			'Tip: drag any point on the graph, click a point to select it, or click empty space to add a point. The coordinates below are the two selected points, and they stay in sync with the table.',
		pointALegend: 'Point A (selected)',
		pointBLegend: 'Point B (selected)',
		pointAHeader: 'Point A',
		pointBHeader: 'Point B',
		xLabel: 'X',
		yLabel: 'Y',
		inputFormatHint: 'Enter a number, decimal, or fraction.',
		calculate: 'Calculate Slope',
		reset: 'Reset',
		tryExample: 'Try an Example',
		resultEmpty: 'Enter at least two points in the table to find a slope.',
		resultLabel: 'Slope',
		primaryNoteConstant:
			'Constant slope — every interval slope is the same, so the points lie on one straight line.',
		resultsHeading: 'Result',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		zoomIn: 'Zoom in',
		zoomOut: 'Zoom out',
		graphReset: 'Reset graph',
		detailsSummary: 'Detailed results',
		resClassificationLabel: 'Classification',
		resIntervalsLabel: 'Interval slopes',
		resSelectedLabel: 'Slope between selected points',
		resEquationLabel: 'Line equation',
		resYInterceptLabel: 'Y-intercept',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you calculate the slope.',
		copySuccess: 'Copied to clipboard.',
		copyFailed: 'Copy failed — select the results manually.',
		copyTitle: 'Slope from Table & Graph Calculator — CalculatorSlope',
		classificationConstant: 'Constant slope (collinear)',
		classificationNonconstant: 'Nonconstant slopes (not collinear)',
		classificationVertical: 'Vertical interval',
		classificationIdentical: 'Identical points',
		errorEmpty: 'Check the inputs above — the slope cannot be calculated yet.',
		graphDescEmpty: 'No graph is shown yet. Enter valid values to draw the points.',
		statusReset: 'Calculator reset. Enter values to find the slope.',
		removeButton: 'Remove',
		graphAriaLabel: 'Interactive coordinate graph of the table',
		graphTitle: 'Table graph',
		graphDescription:
			'Interactive graph showing every point from the table. Drag a point to change it, click a point to select it, or click empty space to add a point. Use the arrow keys when a point is focused.',
		graphRunLabel: 'Run: {run}',
		graphRiseLabel: 'Rise: {rise}',
		graphSlopeLabel: 'm = {slope}',
		graphUndefinedSlope: 'Undefined slope',
		graphPointAriaDraggable:
			'Row {n} at ({x}, {y}){selected}. Use arrow keys to move it, Enter to select it.',
		graphPointAriaStatic: 'Row {n} at ({x}, {y})',
		graphPointSelectedSuffix: ', selected as Point {tag}',
		graphEmptyText: 'Enter points in the table to draw them.',
	},
	templates: {
		stepNumberedTitle: 'Step {n}: {title}',
		errorRowBoth: 'Row {n}: enter both an X and a Y value.',
		errorRowX: 'Row {n} (X): {error}',
		errorRowY: 'Row {n} (Y): {error}',
		errorEmptyTable: 'The table is empty. Enter at least two points.',
		errorTooFewPoints: 'Enter at least two points to find a slope.',
		stepTitleReadPoints: 'Read the points from the table',
		stepReadDetail: 'The table contains the points {points}.',
		intervalIdentical:
			'Rows {a} → {b}: {from} and {to} are the same point, so there is no slope.',
		intervalVertical:
			'Rows {a} → {b}: m = ({y2} − {y1}) / ({x2} − {x1}) = {rise} / 0 — undefined.',
		intervalSlope:
			'Rows {a} → {b}: m = ({y2} − {y1}) / ({x2} − {x1}) = {rise} / {run} = {slope}.',
		stepTitleIntervals: 'Find the slope between each pair of consecutive rows',
		intervalsFormula: 'mᵢ = (yᵢ₊₁ − yᵢ) / (xᵢ₊₁ − xᵢ)',
		stepTitleCompare: 'Compare the interval slopes',
		stepCompareConstantDetail:
			'Every interval slope is {slope}, so the points lie on a single straight line.',
		stepCompareConstantResult: 'Constant slope: m = {slope}.',
		stepTitleEquation: 'Find the equation of the line',
		equationFormula: 'y = mx + b',
		equationSubstitution: 'b = y₁ − m·x₁ = {y} − {slope} × {x} = {b}.',
		equationDetail: 'The y-intercept comes from any point on the line.',
		equationResultFallback: 'y = {slope}x + {b}',
		stepCompareNonconstantDetail:
			'The interval slopes are {values}, so the points do not lie on a single straight line.',
		stepCompareNoSlopeResult: 'No single constant slope.',
		stepCompareVerticalDetail:
			'At least one interval is vertical: two rows share the same x value with different y values, so that interval has no slope.',
		stepCompareIdenticalDetail:
			'Two consecutive rows contain the same point, so that pair has no slope and does not determine a direction.',
		stepTitleSelected: 'Slope between the selected points',
		stepSelectedIdenticalDetail:
			'The selected points {a} and {b} are identical, so they do not determine a unique line.',
		stepSelectedIdenticalResult: 'No unique line.',
		selectedFormula: 'm = (y₂ − y₁) / (x₂ − x₁)',
		stepSelectedUndefinedSub:
			'm = ({y2} − {y1}) / ({x2} − {x1}) = {rise} / 0.',
		stepSelectedUndefinedDetail:
			'The run is zero, so division by zero is not defined and the slope is undefined.',
		stepSelectedUndefinedResult: 'Slope between the selected points: undefined.',
		stepSelectedSub:
			'm = ({y2} − {y1}) / ({x2} − {x1}) = {rise} / {run} = {slope}.',
		stepSelectedDetail: 'The selected points are {a} and {b}.',
		stepSelectedResult: 'Slope between the selected points: m = {slope}.',
		primaryDecimalExact: 'Decimal approximation: {value}',
		primaryDecimalApprox: 'Decimal approximation: ≈ {value}',
		primaryNoteNonconstant:
			'Nonconstant slopes — the interval slopes differ, so the points do not lie on one straight line.',
		primaryNoteVertical:
			'Undefined slope — at least one interval is vertical. The slope is undefined because the horizontal change is zero.',
		primaryNoteIdentical:
			'Two rows contain identical points, so they do not determine a unique line.',
		primaryNoSingleSlope: 'No single slope',
		primaryUndefined: 'Undefined',
		primaryNoUniqueLine: 'No unique line',
		intervalNoSlope: 'Rows {a} → {b}: no slope',
		intervalUndefined: 'Rows {a} → {b}: undefined',
		intervalSlopeDetail: 'Rows {a} → {b}: {slope}',
		resSelectedWithClassification: '{slope} ({classification})',
		radioAriaA: 'Use row {n} as Point A',
		radioAriaB: 'Use row {n} as Point B',
		inputAriaX: 'Row {n} X value',
		inputAriaY: 'Row {n} Y value',
		removeAria: 'Remove row {n}',
		intervalSlopeWithLabel: 'Rows {a} → {b}: slope {slope}',
		intervalLabelPrefix: 'Interval slopes — ',
		statusConstant: 'Constant slope is {slope}. The points are collinear.',
		statusNonconstant: 'The interval slopes differ. There is no single constant slope.',
		statusVertical: 'Slope is undefined. At least one interval is vertical.',
		statusIdentical: 'No unique line: two rows contain identical points.',
		copyPoints: 'Points: {points}',
		copyClassification: 'Classification: {classification}',
		copyIntervalSlope: 'Interval rows {a} → {b}: {slope}',
		copyIntervalIdentical: 'Interval rows {a} → {b}: no slope (identical points)',
		copyIntervalUndefined: 'Interval rows {a} → {b}: undefined (vertical)',
		copyConstantSlope: 'Constant slope: {slope}',
		copyConstantSlopeNone: 'Constant slope: none',
		copySelectedSlope: 'Slope between selected points: {slope}',
		copySelectedClassification: 'Slope between selected points: {classification}',
		copyEquation: 'Equation: {equation}',
		copyEquationEmpty: 'Equation: —',
		graphDescConstant:
			'Graph of the table points {points}. The points are collinear with a constant slope of {slope}.',
		graphDescNonconstant:
			'Graph of the table points {points}. The points are not collinear, so no single straight line fits them.',
		graphDescVertical:
			'Graph of the table points {points}. At least one interval is vertical, so its slope is undefined.',
		graphDescIdentical:
			'Graph of the table points {points}. Two rows contain identical points, so no unique line is determined.',
	},
};

function tpl(
	strings: TableGraphCalculatorStrings,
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

function ui(strings: TableGraphCalculatorStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

function graphLabels(strings: TableGraphCalculatorStrings): TableGraphLabels {
	return {
		ariaLabel: ui(strings, 'graphAriaLabel'),
		title: ui(strings, 'graphTitle'),
		description: ui(strings, 'graphDescription'),
		runLabel: ui(strings, 'graphRunLabel'),
		riseLabel: ui(strings, 'graphRiseLabel'),
		slopeLabel: ui(strings, 'graphSlopeLabel'),
		undefinedSlope: ui(strings, 'graphUndefinedSlope'),
		pointAriaDraggable: ui(strings, 'graphPointAriaDraggable'),
		pointAriaStatic: ui(strings, 'graphPointAriaStatic'),
		pointSelectedSuffix: ui(strings, 'graphPointSelectedSuffix'),
		emptyText: ui(strings, 'graphEmptyText'),
	};
}

export interface TableRowInput {
	x: string;
	y: string;
}

export type TableViewModel =
	| {
			ok: false;
			status: 'empty' | 'invalid';
			message: string;
			points: Point[];
			analysis: TableAnalysis | null;
	  }
	| {
			ok: true;
			points: Point[];
			analysis: TableAnalysis;
			selected: SlopeResult;
			line: LineEquation | null;
			steps: Step[];
	  };

export const EXAMPLE_COLLINEAR: TableRowInput[] = [
	{ x: '1', y: '3' },
	{ x: '3', y: '7' },
	{ x: '5', y: '11' },
];

export const EXAMPLE_NONCOLLINEAR: TableRowInput[] = [
	{ x: '1', y: '3' },
	{ x: '3', y: '7' },
	{ x: '5', y: '12' },
];

export const EXAMPLE_CONSTANT_ZERO: TableRowInput[] = [
	{ x: '0', y: '5' },
	{ x: '2', y: '5' },
	{ x: '4', y: '5' },
];

function fmt(n: number): string {
	const r = Math.round(n * 100) / 100;
	return Object.is(r, -0) ? '0' : String(r);
}

function fractionFromNumber(n: number): Fraction {
	return Fraction.fromDecimalString(String(Math.round(n * 100) / 100));
}

function formatPoints(points: readonly Point[]): string {
	return points.map((p) => formatPoint(p)).join(', ');
}

/**
 * Parse raw table rows into exact points. A row with both cells blank
 * is skipped (a fresh empty row is not an error); a row with only one
 * cell filled, or a non-numeric cell, is a validation error.
 */
export function parseTableRows(
	rows: readonly TableRowInput[],
	strings: TableGraphCalculatorStrings = EN_STRINGS,
	/** Shared-errors catalogue for this locale. Defaults to {} — with
	 *  no catalogue every math error renders its own English message
	 *  (resolveMathError falls back to it). */
	errors: SharedErrors = {},
):
	| { ok: true; points: Point[] }
	| { ok: false; message: string } {
	const points: Point[] = [];
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i] as TableRowInput;
		const xRaw = row.x.trim();
		const yRaw = row.y.trim();
		if (xRaw === '' && yRaw === '') continue;
		if (xRaw === '' || yRaw === '') {
			return {
				ok: false,
				message: tpl(strings, 'errorRowBoth', { n: String(i + 1) }),
			};
		}
		const x = parseNumber(row.x);
		if (!x.ok) {
			return {
				ok: false,
				message: tpl(strings, 'errorRowX', {
					n: String(i + 1),
					error: resolveMathError(errors, x.error),
				}),
			};
		}
		const y = parseNumber(row.y);
		if (!y.ok) {
			return {
				ok: false,
				message: tpl(strings, 'errorRowY', {
					n: String(i + 1),
					error: resolveMathError(errors, y.error),
				}),
			};
		}
		points.push({ x: x.value, y: y.value });
	}
	return { ok: true, points };
}

/** Worked steps for a table analysis, numbered in order. */
export function tableSteps(
	analysis: TableAnalysis,
	points: readonly Point[],
	selA: number,
	selB: number,
	selected: SlopeResult,
	strings: TableGraphCalculatorStrings = EN_STRINGS,
): Step[] {
	const raw: Step[] = [];

	raw.push({
		title: tpl(strings, 'stepTitleReadPoints'),
		detail: tpl(strings, 'stepReadDetail', { points: formatPoints(points) }),
	});

	// Interval slopes, one substitution per consecutive pair.
	const intervals = intervalSlopes(points);
	const subs = intervals.map((interval) => {
		const from = formatPoint(interval.from);
		const to = formatPoint(interval.to);
		if (interval.identical) {
			return tpl(strings, 'intervalIdentical', {
				a: String(interval.index + 1),
				b: String(interval.index + 2),
				from,
				to,
			});
		}
		if (interval.vertical) {
			return tpl(strings, 'intervalVertical', {
				a: String(interval.index + 1),
				b: String(interval.index + 2),
				y2: interval.to.y.toString(),
				y1: interval.from.y.toString(),
				x2: interval.to.x.toString(),
				x1: interval.from.x.toString(),
				rise: interval.rise.toString(),
			});
		}
		const slope = interval.slope as Fraction;
		return tpl(strings, 'intervalSlope', {
			a: String(interval.index + 1),
			b: String(interval.index + 2),
			y2: interval.to.y.toString(),
			y1: interval.from.y.toString(),
			x2: interval.to.x.toString(),
			x1: interval.from.x.toString(),
			rise: interval.rise.toString(),
			run: interval.run.toString(),
			slope: slope.toString(),
		});
	});
	raw.push({
		title: tpl(strings, 'stepTitleIntervals'),
		formula: tpl(strings, 'intervalsFormula'),
		detail: subs.join(' '),
	});

	if (analysis.classification === 'constant') {
		const m = analysis.constantSlope as Fraction;
		raw.push({
			title: tpl(strings, 'stepTitleCompare'),
			detail: tpl(strings, 'stepCompareConstantDetail', { slope: m.toString() }),
			result: tpl(strings, 'stepCompareConstantResult', { slope: m.toString() }),
		});
		const first = points[0] as Point;
		const b = first.y.sub(m.mul(first.x));
		const line = lineFromPoints(points[0] as Point, points[1] as Point);
		raw.push({
			title: tpl(strings, 'stepTitleEquation'),
			formula: tpl(strings, 'equationFormula'),
			substitution: tpl(strings, 'equationSubstitution', {
				y: first.y.toString(),
				slope: m.toString(),
				x: first.x.toString(),
				b: b.toString(),
			}),
			detail: tpl(strings, 'equationDetail'),
			result: line
				? line.slopeIntercept ?? line.standard
				: tpl(strings, 'equationResultFallback', {
						slope: m.toString(),
						b: b.toString(),
					}),
		});
	} else if (analysis.classification === 'nonconstant') {
		const values = intervals
			.map((interval) => interval.slope?.toString() ?? '—')
			.join(', ');
		raw.push({
			title: tpl(strings, 'stepTitleCompare'),
			detail: tpl(strings, 'stepCompareNonconstantDetail', { values }),
			result: tpl(strings, 'stepCompareNoSlopeResult'),
		});
	} else if (analysis.classification === 'vertical') {
		raw.push({
			title: tpl(strings, 'stepTitleCompare'),
			detail: tpl(strings, 'stepCompareVerticalDetail'),
			result: tpl(strings, 'stepCompareNoSlopeResult'),
		});
	} else if (analysis.classification === 'identical') {
		raw.push({
			title: tpl(strings, 'stepTitleCompare'),
			detail: tpl(strings, 'stepCompareIdenticalDetail'),
			result: tpl(strings, 'stepCompareNoSlopeResult'),
		});
	}

	// Slope between the two selected points.
	const a = points[selA] as Point;
	const b = points[selB] as Point;
	if (selected.kind === 'identical') {
		raw.push({
			title: tpl(strings, 'stepTitleSelected'),
			detail: tpl(strings, 'stepSelectedIdenticalDetail', {
				a: formatPoint(a),
				b: formatPoint(b),
			}),
			result: tpl(strings, 'stepSelectedIdenticalResult'),
		});
	} else if (selected.kind === 'undefined') {
		raw.push({
			title: tpl(strings, 'stepTitleSelected'),
			formula: tpl(strings, 'selectedFormula'),
			substitution: tpl(strings, 'stepSelectedUndefinedSub', {
				y2: b.y.toString(),
				y1: a.y.toString(),
				x2: b.x.toString(),
				x1: a.x.toString(),
				rise: selected.rise.toString(),
			}),
			detail: tpl(strings, 'stepSelectedUndefinedDetail'),
			result: tpl(strings, 'stepSelectedUndefinedResult'),
		});
	} else {
		const m = selected.slope as Fraction;
		raw.push({
			title: tpl(strings, 'stepTitleSelected'),
			formula: tpl(strings, 'selectedFormula'),
			substitution: tpl(strings, 'stepSelectedSub', {
				y2: b.y.toString(),
				y1: a.y.toString(),
				x2: b.x.toString(),
				x1: a.x.toString(),
				rise: selected.rise.toString(),
				run: selected.run.toString(),
				slope: m.toString(),
			}),
			detail: tpl(strings, 'stepSelectedDetail', {
				a: formatPoint(a),
				b: formatPoint(b),
			}),
			result: tpl(strings, 'stepSelectedResult', { slope: m.toString() }),
		});
	}

	// Number the steps in order.
	return raw.map((step, i) => ({
		...step,
		title: tpl(strings, 'stepNumberedTitle', {
			n: String(i + 1),
			title: step.title,
		}),
	}));
}

/** Build the full view model for the current table + selection. */
export function buildTableViewModel(
	rows: readonly TableRowInput[],
	selA: number,
	selB: number,
	strings: TableGraphCalculatorStrings = EN_STRINGS,
	/** Shared-errors catalogue for this locale (see parseTableRows). */
	errors: SharedErrors = {},
): TableViewModel {
	const parsed = parseTableRows(rows, strings, errors);
	if (!parsed.ok) {
		return {
			ok: false,
			status: 'invalid',
			message: parsed.message,
			points: [],
			analysis: null,
		};
	}
	const points = parsed.points;
	if (points.length < 2) {
		return {
			ok: false,
			status: 'empty',
			message:
				points.length === 0
					? tpl(strings, 'errorEmptyTable')
					: tpl(strings, 'errorTooFewPoints'),
			points,
			analysis: null,
		};
	}
	// Clamp the selection to two distinct valid rows.
	const aIndex = Math.max(0, Math.min(selA, points.length - 1));
	let bIndex = Math.max(0, Math.min(selB, points.length - 1));
	if (bIndex === aIndex) bIndex = aIndex === 0 ? 1 : 0;

	const analysis = analyzeTable(points);
	const selected = slopeFromPoints(points[aIndex] as Point, points[bIndex] as Point);
	const line = analysis.collinear
		? lineFromPoints(points[0] as Point, points[1] as Point)
		: null;
	return {
		ok: true,
		points,
		analysis,
		selected,
		line,
		steps: tableSteps(analysis, points, aIndex, bIndex, selected, strings),
	};
}

// ---------------------------------------------------------------------------
// DOM wiring
// ---------------------------------------------------------------------------

type Mode = 'table' | 'graph';

export function initTableGraphCalculator(
	root: HTMLElement | null,
	strings: TableGraphCalculatorStrings = EN_STRINGS,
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

	const tableBody = $('table-body');
	const addRowBtn = $<HTMLButtonElement>('add-row');
	const intervalEl = $('interval-slopes');
	const axEl = $<HTMLInputElement>('tg-ax');
	const ayEl = $<HTMLInputElement>('tg-ay');
	const bxEl = $<HTMLInputElement>('tg-bx');
	const byEl = $<HTMLInputElement>('tg-by');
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
	const graphDesc = $('tg-graph-desc');
	const stepsList = $('steps-list');
	const stepsEmpty = $('steps-empty');

	// ---------- State ----------
	let mode: Mode = 'table';
	let calculated = true; // initial example is calculated on load
	let tableRows: TableRowInput[] = EXAMPLE_COLLINEAR.map((r) => ({ ...r }));
	let selA = 0;
	let selB = 1;
	let lastGood: Extract<TableViewModel, { ok: true }> | null = null;

	const graph = createTableGraph(
		graphContainer,
		{
			onPointChange: (rowIndex, p) => {
				tableRows[rowIndex] = {
					x: fractionFromNumber(p.x).toString(),
					y: fractionFromNumber(p.y).toString(),
				};
				renderTable();
				syncSelectedInputs();
				if (calculated) recompute(false);
			},
			onPointSelect: (rowIndex) => {
				if (rowIndex === selB) {
					const tmp = selA;
					selA = selB;
					selB = tmp;
				} else if (rowIndex !== selA) {
					selB = selA;
					selA = rowIndex;
				}
				renderTable();
				syncSelectedInputs();
				if (calculated) recompute(false);
			},
			onPointAdd: (p) => {
				tableRows.push({
					x: fractionFromNumber(p.x).toString(),
					y: fractionFromNumber(p.y).toString(),
				});
				selB = selA;
				selA = tableRows.length - 1;
				renderTable();
				syncSelectedInputs();
				if (calculated) recompute(false);
			},
		},
		graphLabels(strings),
	);

	// ---------- Mode handling ----------
	function setMode(next: Mode, focusTab = false): void {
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
		if (next === 'graph') syncSelectedInputs();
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

	// ---------- Rendering ----------
	function graphStateFor(
		points: Point[],
		model: TableViewModel,
	): TableGraphState {
		if (!model.ok || points.length < 2) {
			return {
				points: points.map((p) => ({ x: p.x.toNumber(), y: p.y.toNumber() })),
				selected: null,
				extendedLine: false,
				kind: 'none',
				slopeLabel: null,
				rise: null,
				run: null,
				draggable: false,
				clickToAdd: false,
			};
		}
		const selected = model.selected;
		const kind: TableGraphKind =
			selected.kind === 'undefined'
				? 'vertical'
				: selected.kind === 'zero'
					? 'horizontal'
					: selected.kind === 'identical'
						? 'none'
						: 'line';
		// The extended line is drawn only when every point lies on it
		// (collinear), or when the whole table is vertical (one x value).
		const extendedLine =
			model.analysis.collinear || model.analysis.classification === 'vertical';
		return {
			points: points.map((p) => ({ x: p.x.toNumber(), y: p.y.toNumber() })),
			selected: [
				Math.min(selA, points.length - 1),
				Math.min(selB, points.length - 1),
			],
			extendedLine,
			kind,
			slopeLabel: selected.slope ? selected.slope.toString() : null,
			rise: selected.kind !== 'identical' ? selected.rise.toNumber() : null,
			run: selected.kind !== 'identical' ? selected.run.toNumber() : null,
			draggable: true,
			clickToAdd: true,
		};
	}

	function showError(message: string, points: Point[]): void {
		errorEl.textContent = message;
		errorEl.hidden = false;
		contentEl.hidden = true;
		emptyEl.hidden = false;
		emptyEl.textContent = ui(strings, 'errorEmpty');
		stepsEmpty.hidden = false;
		stepsList.innerHTML = '';
		stepsList.hidden = true;
		graph.render(graphStateFor(points, { ok: false, status: 'invalid', message, points, analysis: null }));
		graphDesc.textContent = ui(strings, 'graphDescEmpty');
		lastGood = null;
	}

	function clearError(): void {
		errorEl.textContent = '';
		errorEl.hidden = true;
	}

	function renderResults(model: Extract<TableViewModel, { ok: true }>): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		const { analysis, selected } = model;
		if (analysis.classification === 'constant') {
			const m = analysis.constantSlope as Fraction;
			primaryEl.textContent = m.toString();
			primaryDecimalEl.hidden = false;
			primaryDecimalEl.textContent = m.isInteger()
				? tpl(strings, 'primaryDecimalExact', { value: fmt(m.toNumber()) })
				: tpl(strings, 'primaryDecimalApprox', { value: fmt(m.toNumber()) });
			primaryNoteEl.textContent = ui(strings, 'primaryNoteConstant');
		} else if (analysis.classification === 'nonconstant') {
			primaryEl.textContent = tpl(strings, 'primaryNoSingleSlope');
			primaryDecimalEl.hidden = true;
			primaryNoteEl.textContent = tpl(strings, 'primaryNoteNonconstant');
		} else if (analysis.classification === 'vertical') {
			primaryEl.textContent = tpl(strings, 'primaryUndefined');
			primaryDecimalEl.hidden = true;
			primaryNoteEl.textContent = tpl(strings, 'primaryNoteVertical');
		} else {
			primaryEl.textContent = tpl(strings, 'primaryNoUniqueLine');
			primaryDecimalEl.hidden = true;
			primaryNoteEl.textContent = tpl(strings, 'primaryNoteIdentical');
		}

		const set = (id: string, value: string) => {
			const el = rootEl.querySelector(`#${id}`);
			if (el) el.textContent = value;
		};
		set('res-classification', analysis.classification === 'constant'
			? ui(strings, 'classificationConstant')
			: analysis.classification === 'nonconstant'
				? ui(strings, 'classificationNonconstant')
				: analysis.classification === 'vertical'
					? ui(strings, 'classificationVertical')
					: ui(strings, 'classificationIdentical'));
		const intervals = intervalSlopes(model.points);
		set(
			'res-intervals',
			intervals
				.map((interval) =>
					interval.identical
						? tpl(strings, 'intervalNoSlope', {
								a: String(interval.index + 1),
								b: String(interval.index + 2),
							})
						: interval.vertical
							? tpl(strings, 'intervalUndefined', {
									a: String(interval.index + 1),
									b: String(interval.index + 2),
								})
							: tpl(strings, 'intervalSlopeDetail', {
									a: String(interval.index + 1),
									b: String(interval.index + 2),
									slope: interval.slope?.toString() ?? '—',
								}),
				)
				.join(' · '),
		);
		set(
			'res-selected',
			selected.slope
				? `${selected.slope.toString()} (${selected.classification.toLowerCase()})`
				: selected.classification,
		);
		set(
			'res-equation',
			model.line ? (model.line.slopeIntercept ?? model.line.standard) : '—',
		);
		set(
			'res-y-intercept',
			model.line && model.line.yIntercept ? model.line.yIntercept.toString() : '—',
		);

		graphDesc.textContent =
			analysis.classification === 'constant'
				? tpl(strings, 'graphDescConstant', {
						points: formatPoints(model.points),
						slope: (analysis.constantSlope as Fraction).toString(),
					})
				: analysis.classification === 'nonconstant'
					? tpl(strings, 'graphDescNonconstant', {
							points: formatPoints(model.points),
						})
					: analysis.classification === 'vertical'
						? tpl(strings, 'graphDescVertical', {
								points: formatPoints(model.points),
							})
						: tpl(strings, 'graphDescIdentical', {
								points: formatPoints(model.points),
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
		const model = buildTableViewModel(tableRows, selA, selB, strings, errors);
		if (!model.ok) {
			showError(model.message, model.points);
			renderIntervals();
			return;
		}
		lastGood = model;
		renderResults(model);
		graph.render(graphStateFor(model.points, model));
		renderSteps(model.steps);
		renderIntervals();
		if (announce) {
			statusEl.textContent =
				model.analysis.classification === 'constant'
					? tpl(strings, 'statusConstant', {
							slope: (model.analysis.constantSlope as Fraction).toString(),
						})
					: model.analysis.classification === 'nonconstant'
						? tpl(strings, 'statusNonconstant')
						: model.analysis.classification === 'vertical'
							? tpl(strings, 'statusVertical')
							: tpl(strings, 'statusIdentical');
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
			radioA.name = 'tg-sel-a';
			radioA.checked = i === selA;
			radioA.setAttribute('aria-label', tpl(strings, 'radioAriaA', { n: String(i + 1) }));
			radioA.addEventListener('change', () => {
				selA = i;
				if (selA === selB) selB = selA === 0 ? 1 : 0;
				renderTable();
				syncSelectedInputs();
				if (calculated) recompute(false);
			});
			tdA.appendChild(radioA);
			const tdB = document.createElement('td');
			const radioB = document.createElement('input');
			radioB.type = 'radio';
			radioB.name = 'tg-sel-b';
			radioB.checked = i === selB;
			radioB.setAttribute('aria-label', tpl(strings, 'radioAriaB', { n: String(i + 1) }));
			radioB.addEventListener('change', () => {
				selB = i;
				if (selB === selA) selA = selB === 0 ? 1 : 0;
				renderTable();
				syncSelectedInputs();
				if (calculated) recompute(false);
			});
			tdB.appendChild(radioB);
			const tdX = document.createElement('td');
			const xInput = document.createElement('input');
			xInput.type = 'text';
			xInput.inputMode = 'decimal';
			xInput.value = row.x;
			xInput.setAttribute('aria-label', tpl(strings, 'inputAriaX', { n: String(i + 1) }));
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
			yInput.setAttribute('aria-label', tpl(strings, 'inputAriaY', { n: String(i + 1) }));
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
			removeBtn.textContent = ui(strings, 'removeButton');
			removeBtn.disabled = tableRows.length <= 2;
			removeBtn.setAttribute('aria-label', tpl(strings, 'removeAria', { n: String(i + 1) }));
			removeBtn.addEventListener('click', () => {
				tableRows.splice(i, 1);
				if (selA >= tableRows.length) selA = 0;
				if (selB >= tableRows.length) selB = 1;
				if (selA === selB) selB = selA === 0 ? 1 : 0;
				renderTable();
				syncSelectedInputs();
				if (calculated) recompute(false);
			});
			tdRemove.appendChild(removeBtn);
			tr.append(tdA, tdB, tdX, tdY, tdRemove);
			tableBody.appendChild(tr);
		});
		renderIntervals();
	}

	function renderIntervals(): void {
		const parsed = parseTableRows(tableRows, strings, errors);
		if (!parsed.ok || parsed.points.length < 2) {
			intervalEl.textContent = '';
			return;
		}
		const intervals = intervalSlopes(parsed.points);
		intervalEl.textContent =
			tpl(strings, 'intervalLabelPrefix') +
			intervals
				.map((interval) =>
					interval.identical
						? tpl(strings, 'intervalNoSlope', {
								a: String(interval.index + 1),
								b: String(interval.index + 2),
							})
						: interval.vertical
							? tpl(strings, 'intervalUndefined', {
									a: String(interval.index + 1),
									b: String(interval.index + 2),
								})
							: tpl(strings, 'intervalSlopeWithLabel', {
									a: String(interval.index + 1),
									b: String(interval.index + 2),
									slope: interval.slope?.toString() ?? '—',
								}),
				)
				.join(' · ');
	}

	function syncSelectedInputs(): void {
		const a = tableRows[selA];
		const b = tableRows[selB];
		if (!a || !b) return;
		const sync = (el: HTMLInputElement, value: string) => {
			if (document.activeElement !== el) el.value = value;
		};
		sync(axEl, a.x);
		sync(ayEl, a.y);
		sync(bxEl, b.x);
		sync(byEl, b.y);
	}

	addRowBtn.addEventListener('click', () => {
		tableRows.push({ x: '', y: '' });
		renderTable();
	});

	// Selected-point inputs (Graph mode): write back to the table rows.
	const selectedInputs: [HTMLInputElement, 0 | 1, 'x' | 'y'][] = [
		[axEl, 0, 'x'],
		[ayEl, 0, 'y'],
		[bxEl, 1, 'x'],
		[byEl, 1, 'y'],
	];
	for (const [input, which, coord] of selectedInputs) {
		input.addEventListener('input', () => {
			const rowIndex = which === 0 ? selA : selB;
			const row = tableRows[rowIndex];
			if (!row) return;
			row[coord] = input.value;
			renderTable();
			if (calculated) recompute(false);
			renderIntervals();
		});
	}

	// ---------- Actions ----------
	calcBtn.addEventListener('click', () => {
		calculated = true;
		recompute(true);
	});

	resetBtn.addEventListener('click', () => {
		calculated = false;
		lastGood = null;
		tableRows = [
			{ x: '', y: '' },
			{ x: '', y: '' },
			{ x: '', y: '' },
		];
		selA = 0;
		selB = 1;
		renderTable();
		syncSelectedInputs();
		clearError();
		contentEl.hidden = true;
		emptyEl.hidden = false;
		emptyEl.textContent = ui(strings, 'resultEmpty');
		stepsEmpty.hidden = false;
		stepsList.innerHTML = '';
		stepsList.hidden = true;
		statusEl.textContent = ui(strings, 'statusReset');
		graph.render({
			points: [],
			selected: null,
			extendedLine: false,
			kind: 'none',
			slopeLabel: null,
			rise: null,
			run: null,
			draggable: false,
			clickToAdd: false,
		});
		graphDesc.textContent = ui(strings, 'graphDescEmpty');
	});

	function loadExample(rows: TableRowInput[]): void {
		setMode('table');
		tableRows = rows.map((r) => ({ ...r }));
		selA = 0;
		selB = 1;
		renderTable();
		syncSelectedInputs();
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	tryBtn.addEventListener('click', () => {
		loadExample(EXAMPLE_COLLINEAR);
	});

	// "Try This Example" buttons on worked-example cards (anywhere on page).
	document.addEventListener('click', (ev) => {
		const btn = (ev.target as HTMLElement).closest('[data-table-example]');
		if (!btn) return;
		const kind = (btn as HTMLElement).dataset.tableExample;
		if (kind === 'noncollinear') loadExample(EXAMPLE_NONCOLLINEAR);
		else if (kind === 'constant-zero') loadExample(EXAMPLE_CONSTANT_ZERO);
		else loadExample(EXAMPLE_COLLINEAR);
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const { points, analysis, selected, line } = lastGood;
		const lines = [
			ui(strings, 'copyTitle'),
			tpl(strings, 'copyPoints', { points: formatPoints(points) }),
			tpl(strings, 'copyClassification', {
				classification: analysis.classification,
			}),
			...intervalSlopes(points).map((interval) =>
				interval.slope
					? tpl(strings, 'copyIntervalSlope', {
							a: String(interval.index + 1),
							b: String(interval.index + 2),
							slope: interval.slope.toString(),
						})
					: interval.identical
						? tpl(strings, 'copyIntervalIdentical', {
								a: String(interval.index + 1),
								b: String(interval.index + 2),
							})
						: tpl(strings, 'copyIntervalUndefined', {
								a: String(interval.index + 1),
								b: String(interval.index + 2),
							}),
			),
			analysis.constantSlope
				? tpl(strings, 'copyConstantSlope', {
						slope: analysis.constantSlope.toString(),
					})
				: tpl(strings, 'copyConstantSlopeNone'),
			selected.slope
				? tpl(strings, 'copySelectedSlope', {
						slope: selected.slope.toString(),
					})
				: tpl(strings, 'copySelectedClassification', {
						classification: selected.classification,
					}),
			line
				? tpl(strings, 'copyEquation', {
						equation: line.slopeIntercept ?? line.standard,
					})
				: tpl(strings, 'copyEquationEmpty'),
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
	syncSelectedInputs();
	recompute(false);
}
