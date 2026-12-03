/**
 * parallelPerpendicular.ts — Parallel and Perpendicular Line calculator (P08).
 * Pure computation + DOM wiring. The math engine (src/lib/math/equation)
 * is the only place calculations happen; results, graph, steps and copied
 * text are all rendered from the same validated computation.
 *
 * Modes: Parallel; Perpendicular.
 * Reference inputs: slope + point; equation + point; two points + point.
 * Formulas: parallel m₂ = m₁; perpendicular m₂ = −1/m₁ (m₁m₂ = −1) for
 * finite nonzero slopes; new line y − y₁ = m₂(x − x₁).
 *
 * Rules: the negative reciprocal is never applied to zero or undefined
 * slopes — perpendicular to horizontal is vertical, perpendicular to
 * vertical is horizontal. Distinct parallel lines never intersect;
 * coincident lines are identified separately. The graph uses EQUAL axis
 * scaling so the right-angle marker is a true right angle.
 *
 * i18n: every user-facing string this module produces lives in
 * EN_STRINGS above ({ui} = static labels, {templates} = strings with
 * {placeholders} filled from structured data). The ref/compute
 * functions and initParallelPerpendicularCalculator() take
 * `strings = EN_STRINGS` as an optional last parameter; callers that
 * pass nothing get byte-identical English output. Parse errors from
 * src/lib/math (invalid input text or equation) pass through
 * untranslated: they are shared across calculators and localising
 * them is a later cross-calculator job.
 */
import {
	Fraction,
	parseEquation,
	parseNumber,
	parsedEquationToLine,
	parallelSlope,
	perpendicularSlope,
	lineFromPoints,
	lineFromSlopePoint,
	type LineEquation,
	type Point,
	type Step,
} from '../math/index.js';

import type { CalculatorStrings } from '../../i18n/content.js';
import {
	resolveMathError,
	type SharedErrors,
} from '../../i18n/errorMessages.js';

/** Strings type for this calculator: the shared CalculatorStrings shape. */
export type ParallelPerpendicularStrings = CalculatorStrings;

/**
 * All user-facing strings this calculator produces, in English.
 * `ui` = static labels (no placeholders). `templates` = strings with
 * {placeholders}, filled from structured data at render time.
 * Placeholder names must never be renamed by translators — the code
 * fills them by name. This object is pasted verbatim into
 * src/i18n/pages/parallel-perpendicular-line-calculator/en.json
 * (`calculator` key) via `node --experimental-strip-types
 * scripts/dump-calc-strings.mjs parallelPerpendicular`; never
 * hand-copy it.
 */
export const EN_STRINGS: ParallelPerpendicularStrings = {
	ui: {
		calculatorHeading: 'Parallel and perpendicular line calculator',
		modeLabel: 'Calculator mode',
		modeParallel: 'Parallel',
		modePerpendicular: 'Perpendicular',
		refLabel: 'Reference line input',
		refSlopePoint: 'Slope & Point',
		refEquationPoint: 'Equation & Point',
		refTwoPoints: 'Two Points',
		refSlopeLabel: 'Reference slope',
		refVerticalLabel: 'Vertical reference line',
		inputHint: 'Enter a number, decimal, or fraction. Tick the box instead when the reference line is vertical.',
		refPointLegend: 'Point on the reference line',
		refEqLabel: 'Reference equation',
		equationHint: 'Enter an equation such as y = 2x + 1, 2x + 4y = 12, or x = 4.',
		refFirstLegend: 'First point on the reference line',
		refSecondLegend: 'Second point on the reference line',
		twoPointsHint: 'Enter two distinct points on the reference line.',
		throughLegend: 'Point the new line passes through',
		calculateButton: 'Calculate Line',
		resetButton: 'Reset',
		tryExampleButton: 'Try an Example',
		resultsHeading: 'Result',
		resultEmptyInitial: 'Enter the reference line and a point to calculate the new line.',
		resultLabel: 'New line',
		copyButton: 'Copy Result',
		graphSummary: 'Graph',
		detailsSummary: 'Detailed results',
		detailRefSlope: 'Reference slope',
		detailRefEquation: 'Reference equation',
		detailNewSlope: 'New slope',
		detailNewEquation: 'New equation',
		detailRelationship: 'Relationship',
		detailIntersection: 'Intersection',
		stepsHeading: 'Step-by-step solution',
		stepsEmpty: 'Calculation steps will appear here after you calculate the line.',
		graphAriaLabel: 'Interactive parallel and perpendicular lines graph',
		graphTitle: 'Parallel and perpendicular lines graph',
		graphDescription: 'Interactive graph showing the reference line and the calculated parallel or perpendicular line. Drag the through point to move the new line.',
		graphEmptyText: 'Enter values to draw the lines.',
	},
	templates: {
		errorDegenerateAll: 'This equation is satisfied by every point, so it does not determine a unique straight line.',
		errorDegenerateNone: 'This equation has no solution, so it does not represent a straight line.',
		errorNotUniqueLine: 'This equation does not represent a unique straight line.',
		errorDistinctPoints: 'Enter two distinct points to determine a unique line.',
		errorEmpty: 'Check the inputs above — the new line cannot be calculated yet.',
		graphDescEmpty: 'No lines are shown yet. Enter valid values to draw the reference line and the new line.',
		graphDescCoincident: 'Graph of the reference line {ref} and the {mode} line {new} through {point}. The lines coincide.',
		graphDescIntersection: 'Graph of the reference line {ref} and the {mode} line {new} through {point}. They intersect at {intersection}.',
		graphDescParallel: 'Graph of the reference line {ref} and the {mode} line {new} through {point}. The lines are parallel and never intersect.',
		graphModeParallel: 'parallel',
		graphModePerpendicular: 'perpendicular',
		primarySubVertical: 'New slope: undefined (vertical line)',
		primarySub: 'New slope: {slope} (decimal {decimal})',
		primaryNoteCoincident: 'Coincident — the new line is the same line as the reference line.',
		primaryNoteParallel: 'Parallel lines — the same slope, and the lines never intersect.',
		primaryNotePerp: 'Perpendicular lines — they meet at right angles at {point}.',
		detailSlopeUndefined: 'Undefined',
		relationshipCoincident: 'Coincident',
		relationshipParallel: 'Parallel',
		relationshipPerp: 'Perpendicular',
		intersectionCoincident: 'Infinitely many (same line)',
		intersectionNone: 'None (parallel lines never meet)',
		statusResult: 'New line: {equation}.',
		statusReset: 'Calculator reset. Enter values to calculate the parallel or perpendicular line.',
		copyTitle: 'Parallel and Perpendicular Line Calculator — CalculatorSlope',
		copyRef: 'Reference line: {equation}',
		copyNewSlopeVertical: 'New slope: Undefined (vertical line)',
		copyNewSlope: 'New slope: {slope}',
		copyNewLine: 'New line: {equation}',
		copyThrough: 'Through point: {point}',
		copyRelationshipCoincident: 'Relationship: Coincident',
		copyIntersection: 'Intersection: {point}',
		copyRelationshipParallel: 'Relationship: Parallel (no intersection)',
		copySuccess: 'Copied to clipboard.',
		copyFailed: 'Copy failed — select the results manually.',
		graphRefLabel: 'Reference: {equation}',
		graphNewLabel: 'New: {equation}',
		graphIntersectionLabel: 'Intersection {point}',
		graphThroughAriaDraggable: 'Through point at {point}. Use arrow keys to move it.',
		graphThroughAriaStatic: 'Through point at {point}',
		graphPointLabel: 'P {point}',
		slopeTextUndefined: 'undefined (vertical)',
		stepTitleIdentifyRef: 'Step 1: Identify the reference line',
		stepIdentifyRefDetail: 'The reference line is {equation}, with slope {slope}.',
		stepIdentifyRefResult: 'Reference: {equation}',
		stepTitleParallelSlope: 'Step 2: Find the parallel slope',
		stepTitlePerpendicularSlope: 'Step 2: Find the perpendicular slope',
		formulaParallel: 'm₂ = m₁',
		formulaPerpendicular: 'm₂ = −1 / m₁',
		stepParallelDetail: 'Parallel lines have the same slope, so the new slope equals the reference slope.',
		stepPerpVerticalDetail: 'The reference line is vertical, so the perpendicular line is horizontal with slope 0. The negative reciprocal is not applied to an undefined slope.',
		stepPerpZeroDetail: 'The reference line is horizontal (slope 0), so the perpendicular line is vertical with an undefined slope. The negative reciprocal is not applied to a zero slope.',
		stepPerpDetail: 'Perpendicular slopes are negative reciprocals: m₂ = −1 / {slope} = {newSlope}, and m₁ × m₂ = −1.',
		stepSlopeResult: 'New slope = {slope}',
		stepTitlePointSlope: 'Step 3: Use the point-slope form through the given point',
		formulaPointSlope: 'y − y₁ = m₂(x − x₁)',
		stepPointSlopeVerticalSub: 'The new line is vertical through {point}.',
		stepPointSlopeSub: 'y − {y} = {slope}(x − {x})',
		stepPointSlopeDetail: 'The new line passes through {point}.',
		stepPointSlopeResult: 'New line: {equation}',
		stepTitleRelationship: 'Step 4: State the relationship',
		stepRelationshipCoincidentDetail: 'The through point lies on the reference line and the slopes are equal, so the new line coincides with the reference line — it is the same line, not a distinct parallel.',
		stepRelationshipParallelDetail: 'The two lines have the same slope but are distinct, so they are parallel and never intersect.',
		stepRelationshipPerpDetail: 'The two lines meet at right angles at {point}.',
		stepRelationshipCoincidentResult: 'Coincident lines',
		stepRelationshipParallelResult: 'Parallel lines — no intersection',
		stepRelationshipPerpResult: 'Intersection: {point}',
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
	strings: ParallelPerpendicularStrings,
	key: string,
	vars: Record<string, string> = {},
): string {
	const raw = strings.templates[key] ?? EN_STRINGS.templates[key] ?? key;
	return fillTemplate(raw, vars);
}

/** Look a static UI label up in `strings` (EN fallback as above). */
function ui(strings: ParallelPerpendicularStrings, key: string): string {
	return strings.ui[key] ?? EN_STRINGS.ui[key] ?? key;
}

export type PPMode = 'parallel' | 'perpendicular';
export type RefInput = 'slope-point' | 'equation-point' | 'two-points';

export interface RefLine {
	slope: Fraction | null;
	isVertical: boolean;
	/** A point on the reference line (used to draw it). */
	anchor: Point;
	equation: string;
}

export interface PPComputation {
	mode: PPMode;
	ref: RefLine;
	newSlope: Fraction | null;
	newIsVertical: boolean;
	newEquation: string;
	through: Point;
	coincident: boolean;
	/** Intersection point, or null when the lines are parallel (distinct or coincident). */
	intersection: Point | null;
	steps: Step[];
}

export type PPOutcome =
	| { ok: true; result: PPComputation }
	| { ok: false; message: string };

/** Unicode minus sign (U+2212), used in every rendered string. */
const MINUS = '−';

function display(f: Fraction): string {
	return f.toString().replace('-', MINUS);
}

function formatPoint(p: Point): string {
	return `(${display(p.x)}, ${display(p.y)})`;
}

/** Reference line from a slope (or vertical) and a point on it. */
export function refFromSlopePoint(
	m: Fraction | null,
	isVertical: boolean,
	anchor: Point,
): RefLine {
	if (isVertical) {
		return {
			slope: null,
			isVertical: true,
			anchor,
			equation: `x = ${display(anchor.x)}`,
		};
	}
	const line = lineFromSlopePoint(m as Fraction, anchor);
	return {
		slope: m,
		isVertical: false,
		anchor,
		equation: line.slopeIntercept ?? line.standard,
	};
}

/** Reference line from a parsed equation. */
export function refFromEquation(
	raw: string,
	strings: ParallelPerpendicularStrings = EN_STRINGS,
	/** Shared-errors catalogue for this locale. Defaults to {} — with
	 *  no catalogue every math error renders its own English message
	 *  (resolveMathError falls back to it). */
	errors: SharedErrors = {},
): { ok: true; ref: RefLine } | { ok: false; message: string } {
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
			message: tpl(strings, 'errorNotUniqueLine'),
		};
	}
	if (eq.kind === 'vertical') {
		return {
			ok: true,
			ref: {
				slope: null,
				isVertical: true,
				anchor: { x: eq.x, y: new Fraction(0) },
				equation: `x = ${display(eq.x)}`,
			},
		};
	}
	const m = line.slope as Fraction;
	const b = line.yIntercept as Fraction;
	return {
		ok: true,
		ref: {
			slope: m,
			isVertical: false,
			anchor: { x: new Fraction(0), y: b },
			equation: line.slopeIntercept ?? line.standard,
		},
	};
}

/** Reference line from two points defining it. */
export function refFromTwoPoints(
	a: Point,
	b: Point,
	strings: ParallelPerpendicularStrings = EN_STRINGS,
): { ok: true; ref: RefLine } | { ok: false; message: string } {
	if (a.x.equals(b.x) && a.y.equals(b.y)) {
		return {
			ok: false,
			message: tpl(strings, 'errorDistinctPoints'),
		};
	}
	const line = lineFromPoints(a, b);
	if (!line) {
		return {
			ok: false,
			message: tpl(strings, 'errorDistinctPoints'),
		};
	}
	if (line.slope === null) {
		return {
			ok: true,
			ref: {
				slope: null,
				isVertical: true,
				anchor: a,
				equation: `x = ${display(a.x)}`,
			},
		};
	}
	return {
		ok: true,
		ref: {
			slope: line.slope,
			isVertical: false,
			anchor: a,
			equation: line.slopeIntercept ?? line.standard,
		},
	};
}

export function computeParallelPerpendicular(
	mode: PPMode,
	ref: RefLine,
	through: Point,
	strings: ParallelPerpendicularStrings = EN_STRINGS,
): PPOutcome {
	const derived =
		mode === 'parallel'
			? parallelSlope(ref.slope, ref.isVertical)
			: perpendicularSlope(ref.slope, ref.isVertical);
	const newSlope = derived.slope;
	const newIsVertical = derived.isVertical;

	let newEquation: string;
	let newIntercept: Fraction | null = null;
	if (newIsVertical) {
		newEquation = `x = ${display(through.x)}`;
	} else {
		const line: LineEquation = lineFromSlopePoint(newSlope as Fraction, through);
		newEquation = line.slopeIntercept ?? line.standard;
		newIntercept = line.yIntercept;
	}

	// Coincident (parallel only): the through point lies on the reference line.
	let coincident = false;
	if (mode === 'parallel') {
		if (ref.isVertical) {
			coincident = through.x.equals(ref.anchor.x);
		} else {
			const m = ref.slope as Fraction;
			const b = ref.anchor.y.sub(m.mul(ref.anchor.x));
			coincident = through.y.equals(m.mul(through.x).add(b));
		}
	}

	// Intersection (perpendicular only; parallel lines never meet unless coincident).
	let intersection: Point | null = null;
	if (!coincident && mode === 'perpendicular') {
		if (ref.isVertical) {
			intersection = { x: ref.anchor.x, y: through.y };
		} else if (newIsVertical) {
			const m = ref.slope as Fraction;
			const b = ref.anchor.y.sub(m.mul(ref.anchor.x));
			intersection = { x: through.x, y: m.mul(through.x).add(b) };
		} else {
			const m1 = ref.slope as Fraction;
			const b1 = ref.anchor.y.sub(m1.mul(ref.anchor.x));
			const m2 = newSlope as Fraction;
			const b2 = newIntercept as Fraction;
			const x = b2.sub(b1).div(m1.sub(m2));
			intersection = { x, y: m1.mul(x).add(b1) };
		}
	}

	const refSlopeText = ref.isVertical
		? tpl(strings, 'slopeTextUndefined')
		: display(ref.slope as Fraction);
	const newSlopeText = newIsVertical
		? tpl(strings, 'slopeTextUndefined')
		: display(newSlope as Fraction);
	const steps: Step[] = [
		{
			title: tpl(strings, 'stepTitleIdentifyRef'),
			detail: tpl(strings, 'stepIdentifyRefDetail', {
				equation: ref.equation,
				slope: refSlopeText,
			}),
			result: tpl(strings, 'stepIdentifyRefResult', {
				equation: ref.equation,
			}),
		},
		{
			title:
				mode === 'parallel'
					? tpl(strings, 'stepTitleParallelSlope')
					: tpl(strings, 'stepTitlePerpendicularSlope'),
			formula:
				mode === 'parallel'
					? tpl(strings, 'formulaParallel')
					: tpl(strings, 'formulaPerpendicular'),
			detail:
				mode === 'parallel'
					? tpl(strings, 'stepParallelDetail')
					: ref.isVertical
						? tpl(strings, 'stepPerpVerticalDetail')
						: (ref.slope as Fraction).isZero()
							? tpl(strings, 'stepPerpZeroDetail')
							: tpl(strings, 'stepPerpDetail', {
									slope: display(ref.slope as Fraction),
									newSlope: newSlopeText,
								}),
			result: tpl(strings, 'stepSlopeResult', { slope: newSlopeText }),
		},
		{
			title: tpl(strings, 'stepTitlePointSlope'),
			formula: tpl(strings, 'formulaPointSlope'),
			substitution: newIsVertical
				? tpl(strings, 'stepPointSlopeVerticalSub', {
						point: formatPoint(through),
					})
				: tpl(strings, 'stepPointSlopeSub', {
						y: display(through.y),
						slope: display(newSlope as Fraction),
						x: display(through.x),
					}),
			detail: tpl(strings, 'stepPointSlopeDetail', {
				point: formatPoint(through),
			}),
			result: tpl(strings, 'stepPointSlopeResult', {
				equation: newEquation,
			}),
		},
		{
			title: tpl(strings, 'stepTitleRelationship'),
			detail: coincident
				? tpl(strings, 'stepRelationshipCoincidentDetail')
				: mode === 'parallel'
					? tpl(strings, 'stepRelationshipParallelDetail')
					: tpl(strings, 'stepRelationshipPerpDetail', {
							point: formatPoint(intersection as Point),
						}),
			result: coincident
				? tpl(strings, 'stepRelationshipCoincidentResult')
				: mode === 'parallel'
					? tpl(strings, 'stepRelationshipParallelResult')
					: tpl(strings, 'stepRelationshipPerpResult', {
							point: formatPoint(intersection as Point),
						}),
		},
	];

	return {
		ok: true,
		result: {
			mode,
			ref,
			newSlope,
			newIsVertical,
			newEquation,
			through,
			coincident,
			intersection,
			steps,
		},
	};
}

// ---------- Two-line graph (page-scoped, equal scaling) ----------

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 640;
const VIEW_H = 360;
const PAD = 48;

const COLORS = {
	grid: '#e2e8f0',
	axis: '#475569',
	refLine: '#4f46e5',
	newLine: '#7c3aed',
	point: '#7c3aed',
	pointFill: '#ffffff',
	label: '#475569',
};

export interface PPGraphState {
	result: PPComputation | null;
	draggable: boolean;
}

export interface PPGraphCallbacks {
	onThroughChange: (point: { x: number; y: number }) => void;
}

/**
 * Optional labels for the parallel/perpendicular graph's user-facing
 * strings. All fields are optional; omitted fields fall back to the
 * pre-i18n English text, so existing callers that pass nothing see no
 * change. `{equation}` / `{point}` are filled from the computation.
 */
export interface PPGraphLabels {
	ariaLabel?: string;
	title?: string;
	description?: string;
	emptyText?: string;
	refLabel?: string;
	newLabel?: string;
	intersectionLabel?: string;
	throughAriaDraggable?: string;
	throughAriaStatic?: string;
	pointLabel?: string;
}

const DEFAULT_GRAPH_LABELS: Required<PPGraphLabels> = {
	ariaLabel: 'Interactive parallel and perpendicular lines graph',
	title: 'Parallel and perpendicular lines graph',
	description:
		'Interactive graph showing the reference line and the calculated parallel or perpendicular line. Drag the through point to move the new line.',
	emptyText: 'Enter values to draw the lines.',
	refLabel: 'Reference: {equation}',
	newLabel: 'New: {equation}',
	intersectionLabel: 'Intersection {point}',
	throughAriaDraggable: 'Through point at {point}. Use arrow keys to move it.',
	throughAriaStatic: 'Through point at {point}',
	pointLabel: 'P {point}',
};

function fillGraphLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

function gel<K extends keyof SVGElementTagNameMap>(
	tag: K,
	attrs: Record<string, string | number | undefined> = {},
): SVGElementTagNameMap[K] {
	const node = document.createElementNS(SVG_NS, tag);
	for (const [k, v] of Object.entries(attrs)) {
		if (v === undefined) continue;
		node.setAttribute(k, String(v));
	}
	return node;
}

function gtext(
	x: number,
	y: number,
	content: string,
	attrs: Record<string, string | number> = {},
): SVGTextElement {
	const t = gel('text', {
		x: x.toFixed(1),
		y: y.toFixed(1),
		'font-size': 12,
		fill: COLORS.label,
		'font-family': 'Inter, system-ui, sans-serif',
		'paint-order': 'stroke',
		stroke: '#ffffff',
		'stroke-width': 3,
		'stroke-linejoin': 'round',
		...attrs,
	});
	t.textContent = content;
	return t;
}

function gformat(n: number): string {
	const r = Math.round(n * 100) / 100;
	return Object.is(r, -0) ? '0' : String(r);
}

function gniceStep(range: number, targetCount = 8): number {
	if (!isFinite(range) || range <= 0) return 1;
	const raw = range / targetCount;
	const mag = Math.pow(10, Math.floor(Math.log10(raw)));
	for (const m of [1, 2, 5, 10]) {
		if (raw <= m * mag) return m * mag;
	}
	return 10 * mag;
}

export function createParallelGraph(
	container: HTMLElement,
	callbacks: PPGraphCallbacks,
	labels: PPGraphLabels = {},
): { render(state: PPGraphState): void; destroy(): void } {
	const L: Required<PPGraphLabels> = { ...DEFAULT_GRAPH_LABELS, ...labels };
	const svg = gel('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': L.ariaLabel,
		'aria-describedby': 'graph-desc',
	});
	const titleEl = gel('title');
	titleEl.textContent = L.title;
	const descEl = gel('desc');
	descEl.textContent = L.description;
	svg.append(titleEl, descEl);
	container.appendChild(svg);

	let current: PPGraphState | null = null;
	let dragging = false;

	function render(state: PPGraphState): void {
		current = state;
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);

		const result = state.result;
		// Anchor points for auto-fit: through point, reference anchor, intersection.
		const fitPts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
		if (result) {
			fitPts.push({
				x: result.through.x.toNumber(),
				y: result.through.y.toNumber(),
			});
			fitPts.push({
				x: result.ref.anchor.x.toNumber(),
				y: result.ref.anchor.y.toNumber(),
			});
			if (result.intersection) {
				fitPts.push({
					x: result.intersection.x.toNumber(),
					y: result.intersection.y.toNumber(),
				});
			}
		}
		const xs = fitPts.map((p) => p.x);
		const ys = fitPts.map((p) => p.y);
		const minX = Math.min(...xs);
		const maxX = Math.max(...xs);
		const minY = Math.min(...ys);
		const maxY = Math.max(...ys);
		const cx = (minX + maxX) / 2;
		const cy = (minY + maxY) / 2;
		const span = Math.max(maxX - minX, maxY - minY, 4);
		let scale = Math.min((VIEW_W - PAD * 2) / span, (VIEW_H - PAD * 2) / span);
		scale = Math.max(8, Math.min(scale, 90));

		const toPixel = (p: { x: number; y: number }): { px: number; py: number } => ({
			px: VIEW_W / 2 + (p.x - cx) * scale,
			py: VIEW_H / 2 - (p.y - cy) * scale,
		});
		const xMin = cx - VIEW_W / 2 / scale - 1;
		const xMax = cx + VIEW_W / 2 / scale + 1;
		const yMin = cy - VIEW_H / 2 / scale - 1;
		const yMax = cy + VIEW_H / 2 / scale + 1;
		const step = gniceStep(Math.max(xMax - xMin, yMax - yMin));
		const g = gel('g');

		for (let gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
			const { px } = toPixel({ x: gx, y: 0 });
			g.appendChild(
				gel('line', { x1: px, y1: 0, x2: px, y2: VIEW_H, stroke: COLORS.grid, 'stroke-width': 1 }),
			);
		}
		for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
			const { py } = toPixel({ x: 0, y: gy });
			g.appendChild(
				gel('line', { x1: 0, y1: py, x2: VIEW_W, y2: py, stroke: COLORS.grid, 'stroke-width': 1 }),
			);
		}
		const origin = toPixel({ x: 0, y: 0 });
		g.appendChild(
			gel('line', { x1: 0, y1: origin.py, x2: VIEW_W, y2: origin.py, stroke: COLORS.axis, 'stroke-width': 1.5 }),
		);
		g.appendChild(
			gel('line', { x1: origin.px, y1: 0, x2: origin.px, y2: VIEW_H, stroke: COLORS.axis, 'stroke-width': 1.5 }),
		);
		for (let gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
			if (Math.abs(gx) < 1e-9) continue;
			const { px } = toPixel({ x: gx, y: 0 });
			g.appendChild(gtext(px + 3, origin.py + 15, gformat(gx)));
		}
		for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
			if (Math.abs(gy) < 1e-9) continue;
			const { py } = toPixel({ x: 0, y: gy });
			g.appendChild(gtext(origin.px + 5, py + 4, gformat(gy)));
		}
		g.appendChild(gtext(VIEW_W - 14, origin.py - 8, 'x'));
		g.appendChild(gtext(origin.px + 8, 16, 'y'));

		if (!result) {
			g.appendChild(
				gtext(VIEW_W / 2, VIEW_H / 2, L.emptyText, {
					'text-anchor': 'middle',
					fill: COLORS.label,
					'font-size': 14,
				}),
			);
			svg.appendChild(g);
			return;
		}

		// Draw a line (slope/intercept or vertical) across the viewport.
		const drawLine = (
			slope: Fraction | null,
			isVertical: boolean,
			anchor: Point,
			color: string,
		): void => {
			if (isVertical) {
				const px = toPixel({ x: anchor.x.toNumber(), y: 0 }).px;
				g.appendChild(
					gel('line', { x1: px, y1: 8, x2: px, y2: VIEW_H - 8, stroke: color, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
				);
				return;
			}
			const m = (slope as Fraction).toNumber();
			const b = anchor.y.toNumber() - m * anchor.x.toNumber();
			const p1 = toPixel({ x: xMin, y: m * xMin + b });
			const p2 = toPixel({ x: xMax, y: m * xMax + b });
			g.appendChild(
				gel('line', { x1: p1.px, y1: p1.py, x2: p2.px, y2: p2.py, stroke: color, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
			);
		};

		drawLine(result.ref.slope, result.ref.isVertical, result.ref.anchor, COLORS.refLine);
		if (!result.coincident) {
			drawLine(
				result.newSlope,
				result.newIsVertical,
				result.through,
				COLORS.newLine,
			);
		}

		// Labels.
		const refMid = toPixel({
			x: result.ref.anchor.x.toNumber(),
			y: result.ref.anchor.y.toNumber(),
		});
		g.appendChild(
			gtext(refMid.px + 10, refMid.py - 10, fillGraphLabel(L.refLabel, { equation: result.ref.equation }), {
				fill: COLORS.refLine,
				'font-weight': '600',
			}),
		);
		const newMid = toPixel({
			x: result.through.x.toNumber(),
			y: result.through.y.toNumber(),
		});
		g.appendChild(
			gtext(newMid.px + 10, newMid.py + 22, fillGraphLabel(L.newLabel, { equation: result.newEquation }), {
				fill: COLORS.newLine,
				'font-weight': '600',
			}),
		);

		// Intersection + right-angle marker (perpendicular only).
		if (result.intersection) {
			const ip = toPixel({
				x: result.intersection.x.toNumber(),
				y: result.intersection.y.toNumber(),
			});
			g.appendChild(
				gel('circle', { cx: ip.px, cy: ip.py, r: 5, fill: COLORS.newLine, stroke: '#ffffff', 'stroke-width': 2 }),
			);
			g.appendChild(
				gtext(ip.px + 10, ip.py - 10, fillGraphLabel(L.intersectionLabel, { point: formatPoint(result.intersection) }), {
					fill: COLORS.newLine,
					'font-weight': '600',
				}),
			);
			// Right-angle marker: a small square at the intersection, sides
			// along the two lines. Equal scaling makes it a true square.
			const u = unitAlong(result.ref.slope, result.ref.isVertical);
			const v = unitAlong(result.newSlope, result.newIsVertical);
			const s = 0.45;
			const a = { x: result.intersection.x.toNumber() + u.x * s, y: result.intersection.y.toNumber() + u.y * s };
			const b = { x: a.x + v.x * s, y: a.y + v.y * s };
			const c = { x: result.intersection.x.toNumber() + v.x * s, y: result.intersection.y.toNumber() + v.y * s };
			const pa = toPixel(a);
			const pb = toPixel(b);
			const pc = toPixel(c);
			g.appendChild(
				gel('polyline', {
					points: `${pa.px},${pa.py} ${pb.px},${pb.py} ${pc.px},${pc.py}`,
					fill: 'none',
					stroke: COLORS.axis,
					'stroke-width': 1.5,
				}),
			);
		}

		// Draggable through point.
		const tp = toPixel({
			x: result.through.x.toNumber(),
			y: result.through.y.toNumber(),
		});
		const circle = gel('circle', {
			cx: tp.px,
			cy: tp.py,
			r: 8,
			fill: COLORS.pointFill,
			stroke: COLORS.point,
			'stroke-width': 3,
			style: state.draggable ? 'cursor: grab; touch-action: none;' : '',
			tabindex: state.draggable ? '0' : '-1',
			role: state.draggable ? 'slider' : undefined,
			'aria-label': state.draggable
				? fillGraphLabel(L.throughAriaDraggable, { point: formatPoint(result.through) })
				: fillGraphLabel(L.throughAriaStatic, { point: formatPoint(result.through) }),
			'aria-valuemin': state.draggable ? String(Math.floor(xMin) - 1) : undefined,
			'aria-valuemax': state.draggable ? String(Math.ceil(xMax) + 1) : undefined,
			'aria-valuenow': state.draggable ? String(result.through.x.toNumber()) : undefined,
			'aria-valuetext': state.draggable ? formatPoint(result.through) : undefined,
		} as Record<string, string | number>);
		g.appendChild(circle);
		g.appendChild(
			gtext(tp.px + 11, tp.py - 10, fillGraphLabel(L.pointLabel, { point: formatPoint(result.through) }), { 'font-weight': '600' }),
		);

		if (state.draggable) {
			circle.addEventListener('pointerdown', (ev) => {
				ev.preventDefault();
				dragging = true;
				(circle as SVGCircleElement).setPointerCapture(ev.pointerId);
			});
			circle.addEventListener('keydown', (ev) => {
				const stepKey = ev.shiftKey ? 0.1 : 1;
				let nx = result.through.x.toNumber();
				let ny = result.through.y.toNumber();
				if (ev.key === 'ArrowLeft') nx -= stepKey;
				else if (ev.key === 'ArrowRight') nx += stepKey;
				else if (ev.key === 'ArrowUp') ny += stepKey;
				else if (ev.key === 'ArrowDown') ny -= stepKey;
				else return;
				ev.preventDefault();
				callbacks.onThroughChange({
					x: Math.round(nx * 10) / 10,
					y: Math.round(ny * 10) / 10,
				});
			});
		}

		svg.appendChild(g);
		svg.dataset.scale = String(scale);
		svg.dataset.cx = String(cx);
		svg.dataset.cy = String(cy);

		function svgPoint(ev: PointerEvent): { px: number; py: number } {
			const rect = svg.getBoundingClientRect();
			return {
				px: ((ev.clientX - rect.left) / rect.width) * VIEW_W,
				py: ((ev.clientY - rect.top) / rect.height) * VIEW_H,
			};
		}
		svg.onpointermove = (ev) => {
			if (!dragging || !current?.result) return;
			const sc = Number(svg.dataset.scale ?? 40);
			const ccx = Number(svg.dataset.cx ?? 0);
			const ccy = Number(svg.dataset.cy ?? 0);
			const { px, py } = svgPoint(ev);
			const mx = ccx + (px - VIEW_W / 2) / sc;
			const my = ccy - (py - VIEW_H / 2) / sc;
			callbacks.onThroughChange({
				x: Math.round(mx * 2) / 2,
				y: Math.round(my * 2) / 2,
			});
		};
		svg.onpointerup = () => {
			dragging = false;
		};
	}

	/** Unit direction vector along a line (for the right-angle marker). */
	function unitAlong(
		slope: Fraction | null,
		isVertical: boolean,
	): { x: number; y: number } {
		if (isVertical) return { x: 0, y: 1 };
		const m = (slope as Fraction).toNumber();
		const len = Math.hypot(1, m);
		return { x: 1 / len, y: m / len };
	}

	return {
		render,
		destroy() {
			svg.remove();
		},
	};
}

// ---------- DOM wiring ----------

function fmtDecimal(n: number): string {
	const r = Math.round(n * 1000000) / 1000000;
	return (Object.is(r, -0) ? '0' : String(r)).replace('-', MINUS);
}

export function initParallelPerpendicularCalculator(
	root: HTMLElement | null,
	strings: ParallelPerpendicularStrings = EN_STRINGS,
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
	const modeTabs = [...root.querySelectorAll<HTMLButtonElement>('[data-mode-tab]')];
	const refTabs = [...root.querySelectorAll<HTMLButtonElement>('[data-ref-tab]')];
	const refPanels: Record<string, HTMLElement> = {};
	for (const el of root.querySelectorAll<HTMLElement>('[data-ref-panel]')) {
		refPanels[el.dataset.refPanel as string] = el;
	}

	const refSlopeEl = $<HTMLInputElement>('ref-slope-input');
	const refVerticalEl = $<HTMLInputElement>('ref-vertical-input');
	const refXEl = $<HTMLInputElement>('ref-x-input');
	const refYEl = $<HTMLInputElement>('ref-y-input');
	const refEqEl = $<HTMLInputElement>('ref-equation-input');
	const refX1El = $<HTMLInputElement>('ref-x1-input');
	const refY1El = $<HTMLInputElement>('ref-y1-input');
	const refX2El = $<HTMLInputElement>('ref-x2-input');
	const refY2El = $<HTMLInputElement>('ref-y2-input');
	const pxEl = $<HTMLInputElement>('through-x-input');
	const pyEl = $<HTMLInputElement>('through-y-input');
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

	let mode: PPMode = 'parallel';
	let refInput: RefInput = 'slope-point';
	let calculated = true;
	let lastGood: PPComputation | null = null;

	const graphLabels: PPGraphLabels = {
		ariaLabel: ui(strings, 'graphAriaLabel'),
		title: ui(strings, 'graphTitle'),
		description: ui(strings, 'graphDescription'),
		emptyText: ui(strings, 'graphEmptyText'),
		refLabel: tpl(strings, 'graphRefLabel'),
		newLabel: tpl(strings, 'graphNewLabel'),
		intersectionLabel: tpl(strings, 'graphIntersectionLabel'),
		throughAriaDraggable: tpl(strings, 'graphThroughAriaDraggable'),
		throughAriaStatic: tpl(strings, 'graphThroughAriaStatic'),
		pointLabel: tpl(strings, 'graphPointLabel'),
	};
	const graph = createParallelGraph(
		graphContainer,
		{
			onThroughChange: (p) => {
				pxEl.value = String(p.x);
				pyEl.value = String(p.y);
				if (calculated) recompute(false);
			},
		},
		graphLabels,
	);

	function setMode(next: PPMode, focusTab = false): void {
		mode = next;
		for (const tab of modeTabs) {
			const active = tab.dataset.modeTab === next;
			tab.setAttribute('aria-selected', String(active));
			tab.tabIndex = active ? 0 : -1;
			if (active && focusTab) tab.focus();
		}
		if (calculated) recompute(false);
	}

	function setRefInput(next: RefInput, focusTab = false): void {
		refInput = next;
		for (const tab of refTabs) {
			const active = tab.dataset.refTab === next;
			tab.setAttribute('aria-selected', String(active));
			tab.tabIndex = active ? 0 : -1;
			if (active && focusTab) tab.focus();
		}
		for (const [key, panel] of Object.entries(refPanels)) {
			panel.hidden = key !== next;
		}
		if (calculated) recompute(false);
	}

	modeTabs.forEach((tab, i) => {
		tab.addEventListener('click', () => setMode(tab.dataset.modeTab as PPMode));
		tab.addEventListener('keydown', (ev) => {
			let next: number | null = null;
			if (ev.key === 'ArrowRight') next = (i + 1) % modeTabs.length;
			else if (ev.key === 'ArrowLeft') next = (i - 1 + modeTabs.length) % modeTabs.length;
			else if (ev.key === 'Home') next = 0;
			else if (ev.key === 'End') next = modeTabs.length - 1;
			if (next !== null) {
				ev.preventDefault();
				setMode(modeTabs[next].dataset.modeTab as PPMode, true);
			}
		});
	});

	refTabs.forEach((tab, i) => {
		tab.addEventListener('click', () => setRefInput(tab.dataset.refTab as RefInput));
		tab.addEventListener('keydown', (ev) => {
			let next: number | null = null;
			if (ev.key === 'ArrowRight') next = (i + 1) % refTabs.length;
			else if (ev.key === 'ArrowLeft') next = (i - 1 + refTabs.length) % refTabs.length;
			else if (ev.key === 'Home') next = 0;
			else if (ev.key === 'End') next = refTabs.length - 1;
			if (next !== null) {
				ev.preventDefault();
				setRefInput(refTabs[next].dataset.refTab as RefInput, true);
			}
		});
	});

	refVerticalEl.addEventListener('change', () => {
		refSlopeEl.disabled = refVerticalEl.checked;
		if (calculated) recompute(false);
	});

	type Derived =
		| { ok: true; outcome: PPOutcome }
		| { ok: false; message: string };

	function readNumber(
		el: HTMLInputElement,
	): { ok: true; value: Fraction } | { ok: false; message: string } {
		const parsed = parseNumber(el.value);
		if (parsed.ok) return parsed;
		return { ok: false, message: resolveMathError(errors, parsed.error) };
	}

	function readThrough(): { ok: true; point: Point } | { ok: false; message: string } {
		const x = readNumber(pxEl);
		const y = readNumber(pyEl);
		if (!x.ok) return { ok: false, message: x.message };
		if (!y.ok) return { ok: false, message: y.message };
		return { ok: true, point: { x: x.value, y: y.value } };
	}

	function derive(): Derived {
		const through = readThrough();
		if (!through.ok) return { ok: false, message: through.message };

		if (refInput === 'slope-point') {
			const x = readNumber(refXEl);
			const y = readNumber(refYEl);
			if (!x.ok) return { ok: false, message: x.message };
			if (!y.ok) return { ok: false, message: y.message };
			const anchor: Point = { x: x.value, y: y.value };
			if (refVerticalEl.checked) {
				return {
					ok: true,
					outcome: computeParallelPerpendicular(
						mode,
						refFromSlopePoint(null, true, anchor),
						through.point,
						strings,
					),
				};
			}
			const m = readNumber(refSlopeEl);
			if (!m.ok) return { ok: false, message: m.message };
			return {
				ok: true,
				outcome: computeParallelPerpendicular(
					mode,
					refFromSlopePoint(m.value, false, anchor),
					through.point,
					strings,
				),
			};
		}
		if (refInput === 'equation-point') {
			const ref = refFromEquation(refEqEl.value, strings, errors);
			if (!ref.ok) return { ok: false, message: ref.message };
			return {
				ok: true,
				outcome: computeParallelPerpendicular(mode, ref.ref, through.point, strings),
			};
		}
		const x1 = readNumber(refX1El);
		const y1 = readNumber(refY1El);
		const x2 = readNumber(refX2El);
		const y2 = readNumber(refY2El);
		for (const r of [x1, y1, x2, y2]) {
			if (!r.ok) return { ok: false, message: r.message };
		}
		const ref = refFromTwoPoints(
			{ x: (x1 as { value: Fraction }).value, y: (y1 as { value: Fraction }).value },
			{ x: (x2 as { value: Fraction }).value, y: (y2 as { value: Fraction }).value },
			strings,
		);
		if (!ref.ok) return { ok: false, message: ref.message };
		return {
			ok: true,
			outcome: computeParallelPerpendicular(mode, ref.ref, through.point, strings),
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
		graph.render({ result: null, draggable: false });
		graphDesc.textContent = tpl(strings, 'graphDescEmpty');
		lastGood = null;
	}

	function clearError(): void {
		errorEl.textContent = '';
		errorEl.hidden = true;
	}

	function renderResults(result: PPComputation): void {
		clearError();
		contentEl.hidden = false;
		emptyEl.hidden = true;

		primaryEl.textContent = result.newEquation;
		primarySubEl.textContent = result.newIsVertical
			? tpl(strings, 'primarySubVertical')
			: tpl(strings, 'primarySub', {
					slope: display(result.newSlope as Fraction),
					decimal: fmtDecimal((result.newSlope as Fraction).toNumber()),
				});
		primaryNoteEl.textContent = result.coincident
			? tpl(strings, 'primaryNoteCoincident')
			: result.mode === 'parallel'
				? tpl(strings, 'primaryNoteParallel')
				: tpl(strings, 'primaryNotePerp', {
						point: formatPoint(result.intersection as Point),
					});

		const set = (id: string, value: string) => {
			const el = rootEl.querySelector(`#${id}`);
			if (el) el.textContent = value;
		};
		set(
			'res-ref-slope',
			result.ref.isVertical
				? tpl(strings, 'detailSlopeUndefined')
				: display(result.ref.slope as Fraction),
		);
		set('res-ref-equation', result.ref.equation);
		set(
			'res-new-slope',
			result.newIsVertical
				? tpl(strings, 'detailSlopeUndefined')
				: display(result.newSlope as Fraction),
		);
		set('res-new-equation', result.newEquation);
		set(
			'res-relationship',
			result.coincident
				? tpl(strings, 'relationshipCoincident')
				: result.mode === 'parallel'
					? tpl(strings, 'relationshipParallel')
					: tpl(strings, 'relationshipPerp'),
		);
		set(
			'res-intersection',
			result.coincident
				? tpl(strings, 'intersectionCoincident')
				: result.intersection
					? formatPoint(result.intersection)
					: tpl(strings, 'intersectionNone'),
		);

		graph.render({ result, draggable: true });
		const descVars = {
			ref: result.ref.equation,
			mode:
				result.mode === 'parallel'
					? tpl(strings, 'graphModeParallel')
					: tpl(strings, 'graphModePerpendicular'),
			new: result.newEquation,
			point: formatPoint(result.through),
		};
		graphDesc.textContent = result.coincident
			? tpl(strings, 'graphDescCoincident', descVars)
			: result.intersection
				? tpl(strings, 'graphDescIntersection', {
						...descVars,
						intersection: formatPoint(result.intersection),
					})
				: tpl(strings, 'graphDescParallel', descVars);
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
				equation: lastGood.newEquation,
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
		for (const el of [refSlopeEl, refXEl, refYEl, refEqEl, refX1El, refY1El, refX2El, refY2El, pxEl, pyEl]) {
			el.value = '';
		}
		refVerticalEl.checked = false;
		refSlopeEl.disabled = false;
		clearError();
		contentEl.hidden = true;
		emptyEl.hidden = false;
		emptyEl.textContent = ui(strings, 'resultEmptyInitial');
		stepsEmpty.hidden = false;
		stepsList.innerHTML = '';
		stepsList.hidden = true;
		statusEl.textContent = tpl(strings, 'statusReset');
		graph.render({ result: null, draggable: false });
		graphDesc.textContent = tpl(strings, 'graphDescEmpty');
	});

	function loadExample(
		nextMode: PPMode,
		nextRef: RefInput,
		values: Record<string, string>,
	): void {
		setMode(nextMode);
		setRefInput(nextRef);
		if (values.slope !== undefined) refSlopeEl.value = values.slope;
		if (values.vertical !== undefined) {
			refVerticalEl.checked = values.vertical === 'true';
			refSlopeEl.disabled = refVerticalEl.checked;
		}
		if (values.refx !== undefined) refXEl.value = values.refx;
		if (values.refy !== undefined) refYEl.value = values.refy;
		if (values.equation !== undefined) refEqEl.value = values.equation;
		if (values.x1 !== undefined) refX1El.value = values.x1;
		if (values.y1 !== undefined) refY1El.value = values.y1;
		if (values.x2 !== undefined) refX2El.value = values.x2;
		if (values.y2 !== undefined) refY2El.value = values.y2;
		if (values.px !== undefined) pxEl.value = values.px;
		if (values.py !== undefined) pyEl.value = values.py;
		calculated = true;
		recompute(true);
		rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
	}

	tryBtn.addEventListener('click', () =>
		loadExample('parallel', 'slope-point', { slope: '2', refx: '0', refy: '1', px: '3', py: '4' }),
	);

	document.addEventListener('click', (ev) => {
		const btn = (ev.target as HTMLElement).closest('[data-try-example]');
		if (!btn) return;
		const el = btn as HTMLElement;
		const nextMode = (el.dataset.mode ?? 'parallel') as PPMode;
		const nextRef = (el.dataset.ref ?? 'slope-point') as RefInput;
		loadExample(nextMode, nextRef, {
			slope: el.dataset.slope ?? '',
			vertical: el.dataset.vertical ?? '',
			refx: el.dataset.refx ?? '',
			refy: el.dataset.refy ?? '',
			equation: el.dataset.equation ?? '',
			x1: el.dataset.x1 ?? '',
			y1: el.dataset.y1 ?? '',
			x2: el.dataset.x2 ?? '',
			y2: el.dataset.y2 ?? '',
			px: el.dataset.px ?? '',
			py: el.dataset.py ?? '',
		});
	});

	copyBtn.addEventListener('click', async () => {
		if (!lastGood) return;
		const r = lastGood;
		const lines = [
			tpl(strings, 'copyTitle'),
			tpl(strings, 'copyRef', { equation: r.ref.equation }),
			r.newIsVertical
				? tpl(strings, 'copyNewSlopeVertical')
				: tpl(strings, 'copyNewSlope', {
						slope: display(r.newSlope as Fraction),
					}),
			tpl(strings, 'copyNewLine', { equation: r.newEquation }),
			tpl(strings, 'copyThrough', { point: formatPoint(r.through) }),
			r.coincident
				? tpl(strings, 'copyRelationshipCoincident')
				: r.intersection
					? tpl(strings, 'copyIntersection', {
							point: formatPoint(r.intersection),
						})
					: tpl(strings, 'copyRelationshipParallel'),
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

	const liveInputs = [refSlopeEl, refXEl, refYEl, refEqEl, refX1El, refY1El, refX2El, refY2El, pxEl, pyEl];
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
