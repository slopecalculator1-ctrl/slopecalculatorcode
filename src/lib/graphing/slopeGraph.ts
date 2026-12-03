/**
 * slopeGraph.ts — lightweight interactive Cartesian graph (SVG + TypeScript).
 * No external graphing library. Renders axes, grid, points, line, rise/run
 * triangle and labels from a single state object; the math engine remains
 * the source of truth (this module only converts numbers to pixels).
 *
 * Interaction: draggable points (pointer events, mouse + touch), click on
 * empty graph places the nearest point (Graph mode), keyboard arrows move
 * the focused point (1 unit, Shift = 0.1). Equal X/Y scaling is always
 * used so geometric angles are accurate.
 */

import {
	boxInBounds,
	boxesOverlap,
	firstClearPlacement,
	labelBox,
	labelPlacement,
	type LabelBox,
	type LabelPlacement,
} from './labels';

export interface GraphPoint {
	x: number;
	y: number;
}

export type GraphKind = 'line' | 'vertical' | 'horizontal' | 'none';

export interface GraphState {
	/** Two points defining the line, or null when no line is defined. */
	points: [GraphPoint, GraphPoint] | null;
	kind: GraphKind;
	/** Exact slope text for the line label, e.g. "2", "3/4", "0". Null when undefined. */
	slopeLabel: string | null;
	/** Rise/run values for the triangle labels (null when not applicable). */
	rise: number | null;
	run: number | null;
	/** Whether points can be dragged / placed. */
	draggable: boolean;
	/** Whether a click on empty graph space moves the nearest point. */
	clickToPlace: boolean;
}

export interface GraphCallbacks {
	onPointChange: (index: 0 | 1, point: GraphPoint) => void;
	onPointPlace: (point: GraphPoint) => void;
}

/**
 * Localisable labels for the slope graph. Templates use {placeholders}
 * filled with the formatted values. Every field is optional and
 * defaults to the English string the graph used before i18n, so
 * existing callers that pass nothing render exactly as before.
 */
export interface SlopeGraphLabels {
	/** SVG <title>. Default: "Slope graph". */
	title?: string;
	/** SVG <desc>. Default: "Interactive graph showing the line through
	 *  the two points. Drag a point to change it, or use the arrow keys
	 *  when a point is focused." */
	description?: string;
	/** SVG aria-label. Default: "Interactive coordinate graph". */
	ariaLabel?: string;
	/** Template with a {run} placeholder. Default: "Run: {run}". */
	runLabel?: string;
	/** Template with a {rise} placeholder. Default: "Rise: {rise}". */
	riseLabel?: string;
	/** Label near the midpoint of a vertical line. Default:
	 *  "Undefined slope". */
	undefinedSlopeLabel?: string;
	/** Text shown when no line is defined. Default:
	 *  "Enter two points to draw the line." */
	emptyText?: string;
	/** Template with {point} {x} {y}; draggable point aria-label. */
	pointAriaDraggable?: string;
	/** Template with {point} {x} {y}; static point aria-label. */
	pointAriaStatic?: string;
	/** Template with a {slope} placeholder. Default: "m = {slope}". */
	slopeLabel?: string;
	/** Template with {x} {y}; draggable point aria-valuetext. */
	pointValueText?: string;
	/** Template with {point} {x} {y}; visible point label. */
	pointLabel?: string;
}

const DEFAULT_LABELS: Required<SlopeGraphLabels> = {
	title: 'Slope graph',
	description:
		'Interactive graph showing the line through the two points. Drag a point to change it, or use the arrow keys when a point is focused.',
	ariaLabel: 'Interactive coordinate graph',
	runLabel: 'Run: {run}',
	riseLabel: 'Rise: {rise}',
	undefinedSlopeLabel: 'Undefined slope',
	emptyText: 'Enter two points to draw the line.',
	pointAriaDraggable:
		'Point {point} at ({x}, {y}). Use arrow keys to move it.',
	pointAriaStatic: 'Point {point} at ({x}, {y})',
	slopeLabel: 'm = {slope}',
	pointValueText: '({x}, {y})',
	pointLabel: '{point} ({x}, {y})',
};

function fillLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

export interface SlopeGraph {
	render(state: GraphState): void;
	zoomIn(): void;
	zoomOut(): void;
	resetView(): void;
	destroy(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 640;
const VIEW_H = 360;
const PAD = 44;

const COLORS = {
	grid: '#e2e8f0',
	axis: '#475569',
	line: '#4f46e5',
	point: '#4f46e5',
	pointFill: '#ffffff',
	changeX: '#2563eb',
	changeY: '#7c3aed',
	label: '#475569',
};

function niceStep(range: number, targetCount = 8): number {
	if (!isFinite(range) || range <= 0) return 1;
	const raw = range / targetCount;
	const mag = Math.pow(10, Math.floor(Math.log10(raw)));
	for (const m of [1, 2, 5, 10]) {
		if (raw <= m * mag) return m * mag;
	}
	return 10 * mag;
}

function el<K extends keyof SVGElementTagNameMap>(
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

function text(
	x: number,
	y: number,
	content: string,
	attrs: Record<string, string | number> = {},
): SVGTextElement {
	const t = el('text', {
		x: x.toFixed(1),
		y: y.toFixed(1),
		'font-size': 12,
		fill: COLORS.label,
		'font-family': 'Inter, system-ui, sans-serif',
		// White halo so labels stay readable where they sit near lines or
		// other labels (e.g. the point-A label and the Run label).
		'paint-order': 'stroke',
		stroke: '#ffffff',
		'stroke-width': 3,
		'stroke-linejoin': 'round',
		...attrs,
	});
	t.textContent = content;
	return t;
}

function formatTick(n: number): string {
	const r = Math.round(n * 100) / 100;
	return Object.is(r, -0) ? '0' : String(r);
}

export function createSlopeGraph(
	container: HTMLElement,
	callbacks: GraphCallbacks,
	labels: SlopeGraphLabels = {},
): SlopeGraph {
	const L: Required<SlopeGraphLabels> = { ...DEFAULT_LABELS, ...labels };
	const svg = el('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': L.ariaLabel,
		'aria-describedby': 'graph-desc',
	});
	const titleEl = el('title');
	titleEl.textContent = L.title;
	const descEl = el('desc');
	descEl.textContent = L.description;
	svg.append(titleEl, descEl);
	container.appendChild(svg);

	let current: GraphState | null = null;
	/** null = auto-fit; otherwise a fixed scale (px per unit) and center. */
	let userView: { scale: number; cx: number; cy: number } | null = null;
	let dragIndex: 0 | 1 | null = null;

	function toPixel(
		p: GraphPoint,
		scale: number,
		cx: number,
		cy: number,
	): { px: number; py: number } {
		return {
			px: VIEW_W / 2 + (p.x - cx) * scale,
			py: VIEW_H / 2 - (p.y - cy) * scale,
		};
	}

	function toMath(
		px: number,
		py: number,
		scale: number,
		cx: number,
		cy: number,
	): GraphPoint {
		return {
			x: cx + (px - VIEW_W / 2) / scale,
			y: cy - (py - VIEW_H / 2) / scale,
		};
	}

	function render(state: GraphState): void {
		current = state;
		// Clear previous frame (keep title/desc).
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);

		const pts = state.points;
		let cx = 0;
		let cy = 0;
		let scale = 40;

		if (pts) {
			const minX = Math.min(pts[0].x, pts[1].x);
			const maxX = Math.max(pts[0].x, pts[1].x);
			const minY = Math.min(pts[0].y, pts[1].y);
			const maxY = Math.max(pts[0].y, pts[1].y);
			cx = (minX + maxX) / 2;
			cy = (minY + maxY) / 2;
			const spanX = Math.max(maxX - minX, 2);
			const spanY = Math.max(maxY - minY, 2);
			const span = Math.max(spanX, spanY);
			// Auto-fit: the whole span must be visible, so there is no
			// scale floor. (A floor of 8 px/unit cropped wide spans —
			// e.g. pipe slope run 480 showed an x-axis of 200–260 with
			// the points off-screen.) The 90 px/unit cap stays.
			scale = Math.min(
				(VIEW_W - PAD * 2) / span,
				(VIEW_H - PAD * 2) / span,
			);
			scale = Math.min(scale, 90);
		}

		if (userView) {
			scale = userView.scale;
			cx = userView.cx;
			cy = userView.cy;
		}

		const xMin = cx - (VIEW_W / 2 / scale) - 1;
		const xMax = cx + (VIEW_W / 2 / scale) + 1;
		const yMin = cy - (VIEW_H / 2 / scale) - 1;
		const yMax = cy + (VIEW_H / 2 / scale) + 1;
		const step = niceStep(Math.max(xMax - xMin, yMax - yMin));

		const g = el('g');

		// Grid lines.
		for (let gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
			const { px } = toPixel({ x: gx, y: 0 }, scale, cx, cy);
			g.appendChild(
				el('line', {
					x1: px,
					y1: 0,
					x2: px,
					y2: VIEW_H,
					stroke: COLORS.grid,
					'stroke-width': 1,
				}),
			);
		}
		for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
			const { py } = toPixel({ x: 0, y: gy }, scale, cx, cy);
			g.appendChild(
				el('line', {
					x1: 0,
					y1: py,
					x2: VIEW_W,
					y2: py,
					stroke: COLORS.grid,
					'stroke-width': 1,
				}),
			);
		}

		// Axes.
		const origin = toPixel({ x: 0, y: 0 }, scale, cx, cy);
		g.appendChild(
			el('line', {
				x1: 0,
				y1: origin.py,
				x2: VIEW_W,
				y2: origin.py,
				stroke: COLORS.axis,
				'stroke-width': 1.5,
			}),
		);
		g.appendChild(
			el('line', {
				x1: origin.px,
				y1: 0,
				x2: origin.px,
				y2: VIEW_H,
				stroke: COLORS.axis,
				'stroke-width': 1.5,
			}),
		);

		// Tick labels. Their boxes are kept as keep-outs for the data
		// labels placed later, so e.g. the Run label never lands on a
		// tick number.
		const placed: LabelBox[] = [];
		for (let gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
			if (Math.abs(gx) < 1e-9) continue;
			const { px } = toPixel({ x: gx, y: 0 }, scale, cx, cy);
			const tick = formatTick(gx);
			g.appendChild(text(px + 3, origin.py + 15, tick));
			placed.push(labelBox(px + 3, origin.py + 15, tick));
		}
		for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
			if (Math.abs(gy) < 1e-9) continue;
			const { py } = toPixel({ x: 0, y: gy }, scale, cx, cy);
			// Skip the topmost y tick: its box would collide with the
			// "y" axis letter at the top of the axis (py < 29 puts the
			// label inside the letter's box). The gridline still draws.
			if (py < 29) continue;
			const tick = formatTick(gy);
			g.appendChild(text(origin.px + 5, py + 4, tick));
			placed.push(labelBox(origin.px + 5, py + 4, tick));
		}
		g.appendChild(text(VIEW_W - 14, origin.py - 8, 'x'));
		placed.push(labelBox(VIEW_W - 14, origin.py - 8, 'x'));
		g.appendChild(text(origin.px + 8, 16, 'y'));
		placed.push(labelBox(origin.px + 8, 16, 'y'));

		if (pts && state.kind !== 'none') {
			const [a, b] = pts;
			const pa = toPixel(a, scale, cx, cy);
			const pb = toPixel(b, scale, cx, cy);

			// Line extended to the viewport edges.
			const dx = b.x - a.x;
			const dy = b.y - a.y;
			if (state.kind === 'vertical') {
				g.appendChild(
					el('line', {
						x1: pa.px,
						y1: 8,
						x2: pa.px,
						y2: VIEW_H - 8,
						stroke: COLORS.line,
						'stroke-width': 2.5,
						'stroke-linecap': 'round',
					}),
				);
			} else {
				// Parametrize the line and clip at the view bounds.
				const t1 = (xMin - a.x) / (dx || 1e-12);
				const t2 = (xMax - a.x) / (dx || 1e-12);
				const p1 = { x: a.x + dx * t1, y: a.y + dy * t1 };
				const p2 = { x: a.x + dx * t2, y: a.y + dy * t2 };
				const q1 = toPixel(p1, scale, cx, cy);
				const q2 = toPixel(p2, scale, cx, cy);
				g.appendChild(
					el('line', {
						x1: q1.px,
						y1: q1.py,
						x2: q2.px,
						y2: q2.py,
						stroke: COLORS.line,
						'stroke-width': 2.5,
						'stroke-linecap': 'round',
					}),
				);
			}

			// --- Label placement -------------------------------------
			// Every label's box is computed before anything is drawn, so
			// the slope label can move out of the way of a point label
			// (and vice versa) instead of all of them landing on the
			// same spot when the points are close — e.g. slope
			// conversion, where A, B and the slope label pile up at the
			// origin. Each label tries its historical position first;
			// only a collision (or running off the view edge) moves it.
			const labelA = fillLabel(L.pointLabel, {
				point: 'A',
				x: formatTick(a.x),
				y: formatTick(a.y),
			});
			const labelB = fillLabel(L.pointLabel, {
				point: 'B',
				x: formatTick(b.x),
				y: formatTick(b.y),
			});

			// Run / rise labels (triangle only).
			let runPlacement: LabelPlacement | null = null;
			let risePlacement: LabelPlacement | null = null;
			if (
				state.kind === 'line' &&
				state.rise !== null &&
				state.run !== null
			) {
				const corner = toPixel({ x: b.x, y: a.y }, scale, cx, cy);
				const runText = fillLabel(L.runLabel, {
					run: formatTick(state.run),
				});
				const riseText = fillLabel(L.riseLabel, {
					rise: formatTick(state.rise),
				});
				// Run label below the run segment. When point A sits on
				// the x-axis (pipe/ramp: A at the origin) that band is
				// where the x tick labels sit, so push the label below
				// the tick labels instead of over them.
				const runDefault = labelPlacement(
					(pa.px + corner.px) / 2,
					pa.py + 26,
					runText,
					'middle',
				);
				runPlacement = placed.some((k) =>
					boxesOverlap(runDefault.box, k),
				)
					? labelPlacement(
							(pa.px + corner.px) / 2,
							origin.py + 34,
							runText,
							'middle',
						)
					: runDefault;
				// Rise label right of the rise segment. When point B is
				// at the view edge (pipe/ramp after auto-fit) that runs
				// off the right edge, so put it on the left side of the
				// segment instead. The offset is 12, not 8: the rise
				// segment sits at B's x, and B's marker (r=8, stroke 3)
				// reaches to +9.5, so a label at +8 starts exactly on
				// the marker's edge.
				const riseY = (corner.py + pb.py) / 2 + 4;
				const riseCands = [
					labelPlacement(corner.px + 12, riseY, riseText, 'start'),
					labelPlacement(corner.px - 12, riseY, riseText, 'end'),
				];
				risePlacement =
					riseCands.find((c) => boxInBounds(c.box, VIEW_W, VIEW_H)) ??
					riseCands[0];
			}
			const runRiseBoxes = [runPlacement?.box, risePlacement?.box].filter(
				(b): b is LabelBox => b !== undefined,
			);

			// Point labels: above-right first, then below-right,
			// above-left, below-left — first position that stays in the
			// view and clears the tick/axis labels and the run/rise labels.
			const pointCands = (
				q: { px: number; py: number },
				content: string,
			): LabelPlacement[] => [
				labelPlacement(q.px + 11, q.py - 10, content, 'start'),
				labelPlacement(q.px + 11, q.py + 24, content, 'start'),
				labelPlacement(q.px - 11, q.py - 10, content, 'end'),
				labelPlacement(q.px - 11, q.py + 24, content, 'end'),
			];
			const placeA =
				firstClearPlacement(
					pointCands(pa, labelA),
					[...placed, ...runRiseBoxes],
					VIEW_W,
					VIEW_H,
				) ?? labelPlacement(pa.px + 11, pa.py - 10, labelA, 'start');
			const placeB =
				firstClearPlacement(
					pointCands(pb, labelB),
					[...placed, ...runRiseBoxes, placeA.box],
					VIEW_W,
					VIEW_H,
				) ?? labelPlacement(pb.px + 11, pb.py - 10, labelB, 'start');

			// Slope label: try along the line at the midpoint, 75% and
			// 25%, above and below it. The historical midpoint-above
			// position is tried first, so unchanged cases render exactly
			// as before.
			const slopeText =
				state.slopeLabel !== null
					? fillLabel(L.slopeLabel, { slope: state.slopeLabel })
					: state.kind === 'vertical'
						? L.undefinedSlopeLabel
						: null;
			let slopePlacement: LabelPlacement | null = null;
			if (slopeText !== null) {
				const mid = toPixel(
					{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
					scale,
					cx,
					cy,
				);
				const cands: LabelPlacement[] = [];
				for (const f of [0.5, 0.75, 0.25]) {
					const p = toPixel(
						{ x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y) },
						scale,
						cx,
						cy,
					);
					if (f >= 0.5) {
						cands.push(
							labelPlacement(p.px + 10, p.py - 10, slopeText, 'start'),
						);
						cands.push(
							labelPlacement(p.px + 10, p.py + 24, slopeText, 'start'),
						);
					} else {
						cands.push(
							labelPlacement(p.px - 10, p.py - 10, slopeText, 'end'),
						);
						cands.push(
							labelPlacement(p.px - 10, p.py + 24, slopeText, 'end'),
						);
					}
				}
				cands.push(
					labelPlacement(mid.px - 10, mid.py - 10, slopeText, 'end'),
				);
				cands.push(
					labelPlacement(mid.px - 10, mid.py + 24, slopeText, 'end'),
				);
				slopePlacement =
					firstClearPlacement(
						cands,
						[...placed, ...runRiseBoxes, placeA.box, placeB.box],
						VIEW_W,
						VIEW_H,
					) ?? labelPlacement(mid.px + 10, mid.py - 10, slopeText, 'start');
			}

			// Rise / run triangle (only for a defined, non-vertical line).
			if (state.kind === 'line' && state.rise !== null && state.run !== null) {
				const corner = toPixel({ x: b.x, y: a.y }, scale, cx, cy);
				// Horizontal (run) segment.
				g.appendChild(
					el('line', {
						x1: pa.px,
						y1: pa.py,
						x2: corner.px,
						y2: corner.py,
						stroke: COLORS.changeX,
						'stroke-width': 2,
						'stroke-dasharray': '5 4',
					}),
				);
				// Vertical (rise) segment.
				g.appendChild(
					el('line', {
						x1: corner.px,
						y1: corner.py,
						x2: pb.px,
						y2: pb.py,
						stroke: COLORS.changeY,
						'stroke-width': 2,
						'stroke-dasharray': '5 4',
					}),
				);
				// Run / rise labels use the precomputed placements (see
				// above): below the tick band when A sits on the axis,
				// left of the rise segment when B is at the view edge.
				if (runPlacement) {
					g.appendChild(
						text(
							runPlacement.x,
							runPlacement.y,
							fillLabel(L.runLabel, { run: formatTick(state.run) }),
							{ fill: COLORS.changeX, 'text-anchor': 'middle' },
						),
					);
				}
				if (risePlacement) {
					g.appendChild(
						text(
							risePlacement.x,
							risePlacement.y,
							fillLabel(L.riseLabel, { rise: formatTick(state.rise) }),
							{ fill: COLORS.changeY, 'text-anchor': risePlacement.anchor },
						),
					);
				}
			}

			// Slope label at the precomputed placement: the historical
			// midpoint-above spot when it is clear, otherwise the first
			// clear spot along the line.
			if (slopePlacement !== null && slopeText !== null) {
				g.appendChild(
					text(slopePlacement.x, slopePlacement.y, slopeText, {
						fill: COLORS.line,
						'font-weight': '600',
						'text-anchor': slopePlacement.anchor,
					}),
				);
			}

			// Points (draggable when allowed).
			([a, b] as const).forEach((p, i) => {
				const q = toPixel(p, scale, cx, cy);
				const circle = el('circle', {
					cx: q.px,
					cy: q.py,
					r: 8,
					fill: COLORS.pointFill,
					stroke: COLORS.point,
					'stroke-width': 3,
					style: state.draggable ? 'cursor: grab; touch-action: none;' : '',
					tabindex: state.draggable ? '0' : '-1',
					role: state.draggable ? 'slider' : undefined,
					'aria-label': state.draggable
						? fillLabel(L.pointAriaDraggable, {
								point: i === 0 ? 'A' : 'B',
								x: formatTick(p.x),
								y: formatTick(p.y),
							})
						: fillLabel(L.pointAriaStatic, {
								point: i === 0 ? 'A' : 'B',
								x: formatTick(p.x),
								y: formatTick(p.y),
							}),
					// Slider value is the point's x-coordinate; left/right arrows
					// move it by 1 (0.1 with Shift), up/down move y. Bounds are
					// the visible x-range so aria-valuenow always stays in range.
					'aria-valuemin': state.draggable ? String(Math.floor(xMin) - 1) : undefined,
					'aria-valuemax': state.draggable ? String(Math.ceil(xMax) + 1) : undefined,
					'aria-valuenow': state.draggable ? String(p.x) : undefined,
					'aria-valuetext': state.draggable
						? fillLabel(L.pointValueText, {
								x: formatTick(p.x),
								y: formatTick(p.y),
							})
						: undefined,
					'data-point': String(i),
				} as Record<string, string | number>);
				g.appendChild(circle);
				const place = i === 0 ? placeA : placeB;
				const label = text(place.x, place.y, i === 0 ? labelA : labelB, {
					'font-weight': '600',
					fill: COLORS.label,
					'text-anchor': place.anchor,
				});
				g.appendChild(label);

				if (state.draggable) {
					circle.addEventListener('pointerdown', (ev) => {
						ev.preventDefault();
						dragIndex = i as 0 | 1;
						(circle as SVGCircleElement).setPointerCapture(ev.pointerId);
					});
					circle.addEventListener('keydown', (ev) => {
						const stepKey = ev.shiftKey ? 0.1 : 1;
						let nx = p.x;
						let ny = p.y;
						if (ev.key === 'ArrowLeft') nx -= stepKey;
						else if (ev.key === 'ArrowRight') nx += stepKey;
						else if (ev.key === 'ArrowUp') ny += stepKey;
						else if (ev.key === 'ArrowDown') ny -= stepKey;
						else return;
						ev.preventDefault();
						callbacks.onPointChange(i as 0 | 1, {
							x: Math.round(nx * 10) / 10,
							y: Math.round(ny * 10) / 10,
						});
					});
				}
			});
		}

		if (!pts || state.kind === 'none') {
			const msg = text(
				VIEW_W / 2,
				VIEW_H / 2,
				L.emptyText,
				{ 'text-anchor': 'middle', fill: COLORS.label, 'font-size': 14 },
			);
			g.appendChild(msg);
		}

		svg.appendChild(g);

		// Store transform for pointer math.
		svg.dataset.scale = String(scale);
		svg.dataset.cx = String(cx);
		svg.dataset.cy = String(cy);
	}

	function svgPoint(ev: PointerEvent): { px: number; py: number } {
		const rect = svg.getBoundingClientRect();
		return {
			px: ((ev.clientX - rect.left) / rect.width) * VIEW_W,
			py: ((ev.clientY - rect.top) / rect.height) * VIEW_H,
		};
	}

	function snap(v: number): number {
		return Math.round(v * 2) / 2;
	}

	svg.addEventListener('pointermove', (ev) => {
		if (dragIndex === null || !current?.points) return;
		const scale = Number(svg.dataset.scale ?? 40);
		const cx = Number(svg.dataset.cx ?? 0);
		const cy = Number(svg.dataset.cy ?? 0);
		const { px, py } = svgPoint(ev);
		const m = toMath(px, py, scale, cx, cy);
		callbacks.onPointChange(dragIndex, { x: snap(m.x), y: snap(m.y) });
	});

	svg.addEventListener('pointerup', () => {
		dragIndex = null;
	});

	svg.addEventListener('click', (ev) => {
		if (!current || !current.clickToPlace) return;
		if ((ev.target as Element).closest('circle')) return;
		const scale = Number(svg.dataset.scale ?? 40);
		const cx = Number(svg.dataset.cx ?? 0);
		const cy = Number(svg.dataset.cy ?? 0);
		const { px, py } = svgPoint(ev);
		const m = toMath(px, py, scale, cx, cy);
		callbacks.onPointPlace({ x: snap(m.x), y: snap(m.y) });
	});

	return {
		render,
		zoomIn() {
			const scale = Number(svg.dataset.scale ?? 40);
			const cx = Number(svg.dataset.cx ?? 0);
			const cy = Number(svg.dataset.cy ?? 0);
			userView = { scale: Math.min(scale * 1.25, 400), cx, cy };
			if (current) render(current);
		},
		zoomOut() {
			const scale = Number(svg.dataset.scale ?? 40);
			const cx = Number(svg.dataset.cx ?? 0);
			const cy = Number(svg.dataset.cy ?? 0);
			userView = { scale: Math.max(scale / 1.25, 4), cx, cy };
			if (current) render(current);
		},
		resetView() {
			userView = null;
			if (current) render(current);
		},
		destroy() {
			svg.remove();
		},
	};
}
