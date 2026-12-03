/**
 * equationGraph.ts — interactive Cartesian graph for the equation-family
 * calculators (slope-intercept, point-slope, equation of a line).
 *
 * Built on the same lightweight SVG + TypeScript pattern as slopeGraph.ts
 * (no external graphing library, equal X/Y scaling so geometric angles
 * are accurate), extended with:
 * - highlighted x/y-intercept markers with labels,
 * - a live equation label next to the line,
 * - per-point draggable control (e.g. point-slope mode drags the anchor
 *   only; two-points mode drags both points).
 *
 * Math stays independent of rendering: this module only converts numbers
 * to pixels. The math engine remains the source of truth.
 *
 * i18n: createEquationGraph() takes an optional third `labels` argument
 * (EquationGraphLabels) — every field optional, defaulting to the
 * English strings the graph used before, so callers that pass nothing
 * render exactly as before. Calculator libs pass their labels from
 * their EN_STRINGS (see src/lib/calculators/interceptForm.ts).
 */

export interface GraphPoint {
	x: number;
	y: number;
}

export type GraphKind = 'line' | 'vertical' | 'horizontal' | 'none';

export interface GraphIntercept {
	/** Math-coordinate value of the intercept. */
	value: number;
	/** Display label, e.g. "(0, 3)" or "(−1/2, 0)". */
	label: string;
}

export interface GraphState {
	/** Two points defining the line, or null when no line is defined. */
	points: [GraphPoint, GraphPoint] | null;
	kind: GraphKind;
	/** Exact slope text for the line label, e.g. "2", "3/4", "0". Null when undefined. */
	slopeLabel: string | null;
	/** Live equation text, e.g. "y = 3x + 1". Null when not applicable. */
	equationLabel?: string | null;
	/** Intercept markers to highlight (null entry = no such intercept). */
	intercepts?: {
		x: GraphIntercept | null;
		y: GraphIntercept | null;
	};
	/** Rise/run values for the triangle labels (null when not applicable). */
	rise: number | null;
	run: number | null;
	/** Whether points can be dragged / placed. */
	draggable: boolean;
	/** Per-point draggable control; defaults to both draggable when `draggable`. */
	draggableIndex?: [boolean, boolean];
	/** Whether a click on empty graph space moves the nearest point. */
	clickToPlace: boolean;
}

export interface GraphCallbacks {
	onPointChange: (index: 0 | 1, point: GraphPoint) => void;
	onPointPlace: (point: GraphPoint) => void;
}

/**
 * Localisable labels for the equation graph. Templates use
 * {placeholders} filled with the formatted values. Every field is
 * optional and defaults to the English string the graph used before
 * i18n, so existing callers that pass nothing render exactly as before.
 */
export interface EquationGraphLabels {
	/** SVG aria-label. Default: "Interactive coordinate graph". */
	ariaLabel?: string;
	/** SVG title. Default: "Line graph". */
	title?: string;
	/** SVG description. Default: the interactive-graph sentence. */
	description?: string;
	/** Template with a {run} placeholder. Default: "Run: {run}". */
	runLabel?: string;
	/** Template with a {rise} placeholder. Default: "Rise: {rise}". */
	riseLabel?: string;
	/** Template with a {slope} placeholder. Default: "m = {slope}". */
	slopeLabel?: string;
	/** Label for a vertical line. Default: "Undefined slope". */
	undefinedSlope?: string;
	/** Prefix before a y-intercept label. Default: "y-int". */
	yIntPrefix?: string;
	/** Prefix before an x-intercept label. Default: "x-int". */
	xIntPrefix?: string;
	/** Template with {name} {x} {y}; draggable point aria-label. */
	pointAriaDraggable?: string;
	/** Template with {name} {x} {y}; static point aria-label. */
	pointAriaStatic?: string;
	/** Text shown when no line is defined. Default:
	 *  "Enter values to draw the line." */
	emptyText?: string;
}

const DEFAULT_LABELS: Required<EquationGraphLabels> = {
	ariaLabel: 'Interactive coordinate graph',
	title: 'Line graph',
	description:
		'Interactive graph showing the line. Drag a point to change it, or use the arrow keys when a point is focused.',
	runLabel: 'Run: {run}',
	riseLabel: 'Rise: {rise}',
	slopeLabel: 'm = {slope}',
	undefinedSlope: 'Undefined slope',
	yIntPrefix: 'y-int',
	xIntPrefix: 'x-int',
	pointAriaDraggable:
		'Point {name} at ({x}, {y}). Use arrow keys to move it.',
	pointAriaStatic: 'Point {name} at ({x}, {y})',
	emptyText: 'Enter values to draw the line.',
};

function fillLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

export interface EquationGraph {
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
	intercept: '#0f766e',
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
		// other labels.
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

export function createEquationGraph(
	container: HTMLElement,
	callbacks: GraphCallbacks,
	labels: EquationGraphLabels = {},
): EquationGraph {
	const resolved: Required<EquationGraphLabels> = {
		...DEFAULT_LABELS,
		...labels,
	};
	const svg = el('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': resolved.ariaLabel,
		'aria-describedby': 'graph-desc',
	});
	const titleEl = el('title');
	titleEl.textContent = resolved.title;
	const descEl = el('desc');
	descEl.textContent = resolved.description;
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

		// Tick labels.
		for (let gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
			if (Math.abs(gx) < 1e-9) continue;
			const { px } = toPixel({ x: gx, y: 0 }, scale, cx, cy);
			g.appendChild(text(px + 3, origin.py + 15, formatTick(gx)));
		}
		for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
			if (Math.abs(gy) < 1e-9) continue;
			const { py } = toPixel({ x: 0, y: gy }, scale, cx, cy);
			g.appendChild(text(origin.px + 5, py + 4, formatTick(gy)));
		}
		g.appendChild(text(VIEW_W - 14, origin.py - 8, 'x'));
		g.appendChild(text(origin.px + 8, 16, 'y'));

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

			// Rise / run triangle (only for a defined, non-vertical line).
			if (state.kind === 'line' && state.rise !== null && state.run !== null) {
				const corner = toPixel({ x: b.x, y: a.y }, scale, cx, cy);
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
				const midRun = text(
					(pa.px + corner.px) / 2,
					pa.py + 26,
					fillLabel(resolved.runLabel, { run: formatTick(state.run) }),
					{ fill: COLORS.changeX, 'text-anchor': 'middle' },
				);
				const midRise = text(
					corner.px + 8,
					(corner.py + pb.py) / 2 + 4,
					fillLabel(resolved.riseLabel, { rise: formatTick(state.rise) }),
					{ fill: COLORS.changeY },
				);
				g.append(midRun, midRise);
			}

			// Slope + equation labels near the line midpoint, stacked as a
			// pair ABOVE the midpoint so they never sit on the Rise label
			// (which is centred on the triangle at the midpoint height).
			// Clamped so the pair never clips above the view.
			const mid = toPixel(
				{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
				scale,
				cx,
				cy,
			);
			const labelY = Math.max(14, mid.py - 32);
			if (state.slopeLabel !== null) {
				g.appendChild(
					text(mid.px + 10, labelY, fillLabel(resolved.slopeLabel, { slope: state.slopeLabel }), {
						fill: COLORS.line,
						'font-weight': '600',
					}),
				);
			} else if (state.kind === 'vertical') {
				g.appendChild(
					text(mid.px + 10, labelY, resolved.undefinedSlope, {
						fill: COLORS.line,
						'font-weight': '600',
					}),
				);
			}
			// Live equation label, 18px below the slope label.
			if (state.equationLabel) {
				g.appendChild(
					text(mid.px + 10, labelY + 18, state.equationLabel, {
						fill: COLORS.line,
						'font-weight': '600',
					}),
				);
			}

			// Highlighted intercept markers (diamond shape, distinct from
			// the round draggable points; labels carry the meaning).
			const intercepts = state.intercepts;
			if (intercepts) {
				const drawIntercept = (
					p: GraphPoint,
					prefix: string,
					label: string,
				) => {
					const q = toPixel(p, scale, cx, cy);
					const diamond = el('polygon', {
						points: `${q.px},${q.py - 7} ${q.px + 7},${q.py} ${q.px},${q.py + 7} ${q.px - 7},${q.py}`,
						fill: '#ffffff',
						stroke: COLORS.intercept,
						'stroke-width': 2.5,
					});
					g.appendChild(diamond);
					// When the intercept marker sits exactly on a labelled
					// point, the point label already shows the coordinates,
					// so use the short form (the prefix alone) instead of
					// repeating them right under the point label.
					const coincides =
						(Math.abs(p.x - a.x) < 1e-9 && Math.abs(p.y - a.y) < 1e-9) ||
						(Math.abs(p.x - b.x) < 1e-9 && Math.abs(p.y - b.y) < 1e-9);
					const display = coincides ? prefix : `${prefix} ${label}`;
					g.appendChild(
						text(q.px + 11, q.py + 4, display, {
							fill: COLORS.intercept,
							'font-weight': '600',
						}),
					);
				};
				if (intercepts.y) {
					drawIntercept({ x: 0, y: intercepts.y.value }, resolved.yIntPrefix, intercepts.y.label);
				}
				if (intercepts.x) {
					drawIntercept({ x: intercepts.x.value, y: 0 }, resolved.xIntPrefix, intercepts.x.label);
				}
			}

			// Points (draggable when allowed).
			const draggableIndex: [boolean, boolean] = state.draggableIndex ?? [
				state.draggable,
				state.draggable,
			];
			([a, b] as const).forEach((p, i) => {
				const q = toPixel(p, scale, cx, cy);
				const canDrag = state.draggable && draggableIndex[i];
				const circle = el('circle', {
					cx: q.px,
					cy: q.py,
					r: 8,
					fill: COLORS.pointFill,
					stroke: COLORS.point,
					'stroke-width': 3,
					style: canDrag ? 'cursor: grab; touch-action: none;' : '',
					tabindex: canDrag ? '0' : '-1',
					role: canDrag ? 'slider' : undefined,
					'aria-label': canDrag
						? fillLabel(resolved.pointAriaDraggable, {
								name: i === 0 ? 'A' : 'B',
								x: formatTick(p.x),
								y: formatTick(p.y),
							})
						: fillLabel(resolved.pointAriaStatic, {
								name: i === 0 ? 'A' : 'B',
								x: formatTick(p.x),
								y: formatTick(p.y),
							}),
					'aria-valuemin': canDrag ? String(Math.floor(xMin) - 1) : undefined,
					'aria-valuemax': canDrag ? String(Math.ceil(xMax) + 1) : undefined,
					'aria-valuenow': canDrag ? String(p.x) : undefined,
					'aria-valuetext': canDrag
						? `(${formatTick(p.x)}, ${formatTick(p.y)})`
						: undefined,
					'data-point': String(i),
				} as Record<string, string | number>);
				g.appendChild(circle);
				const label = text(
					q.px + 11,
					q.py - 10,
					`${i === 0 ? 'A' : 'B'} (${formatTick(p.x)}, ${formatTick(p.y)})`,
					{ 'font-weight': '600', fill: COLORS.label },
				);
				g.appendChild(label);

				if (canDrag) {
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
				resolved.emptyText,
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
