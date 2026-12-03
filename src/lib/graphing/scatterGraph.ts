/**
 * scatterGraph.ts — interactive scatter plot with a best-fit line (SVG + TypeScript).
 * Used by the Linear Regression and NumPy Slope calculators.
 *
 * Renders data points, the least-squares line through them, and dashed
 * vertical residual segments (actual value to fitted value) for each point.
 * The math engine remains the source of truth: this module only converts
 * numbers to pixels. Points are draggable (pointer, mouse + touch) and
 * keyboard-operable (arrow keys move the focused point 1 unit, Shift = 0.1).
 * Equal X/Y scaling is always used so the line's angle is accurate.
 */

import {
	firstClearPlacement,
	labelBox,
	labelPlacement,
	type LabelBox,
	type LabelPlacement,
} from './labels';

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
	residual: '#dc2626',
	label: '#475569',
};

export interface ScatterPoint {
	x: number;
	y: number;
}

export interface ScatterState {
	/** Data points in input order, or null when no valid data exists. */
	points: ScatterPoint[] | null;
	/** Best-fit slope (null when no unique line fits). */
	slope: number | null;
	/** Best-fit intercept (null when no unique line fits). */
	intercept: number | null;
	/** Whether points can be dragged / moved with the keyboard. */
	draggable: boolean;
	/** Whether to draw dashed residual segments. */
	showResiduals: boolean;
}

export interface ScatterCallbacks {
	onPointChange: (index: number, point: ScatterPoint) => void;
}

export interface ScatterGraph {
	render(state: ScatterState): void;
	destroy(): void;
}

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

/**
 * Localisable labels for the scatter graph, beyond the title/description
 * the caller already passes in `options`. Templates use {placeholders}.
 * Every field is optional and defaults to the English string the graph
 * used before i18n, so existing callers that pass nothing render exactly
 * as before.
 */
export interface ScatterGraphLabels {
	/** Label for the best-fit line. Default: "Best-fit line". */
	bestFitLabel?: string;
	/** Template with {n} {x} {y}; draggable point aria-label. */
	pointAriaDraggable?: string;
	/** Template with {n} {x} {y}; static point aria-label. */
	pointAriaStatic?: string;
	/** Template with {x} {y}; draggable point aria-valuetext. */
	pointValueText?: string;
	/** Template with {n} {x} {y}; visible point label. */
	pointLabel?: string;
	/** Text shown when no points are defined. */
	emptyText?: string;
}

const DEFAULT_SCATTER_LABELS: Required<ScatterGraphLabels> = {
	bestFitLabel: 'Best-fit line',
	pointAriaDraggable:
		'Point {n} at ({x}, {y}). Use arrow keys to move it.',
	pointAriaStatic: 'Point {n} at ({x}, {y})',
	pointValueText: '({x}, {y})',
	pointLabel: 'P{n} ({x}, {y})',
	emptyText: 'Enter at least two points to draw the scatter plot.',
};

function fillScatterLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

export function createScatterGraph(
	container: HTMLElement,
	callbacks: ScatterCallbacks,
	options: { title: string; description: string; labels?: ScatterGraphLabels },
): ScatterGraph {
	const graphLabels: Required<ScatterGraphLabels> = {
		...DEFAULT_SCATTER_LABELS,
		...options.labels,
	};
	const svg = el('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': options.title,
		'aria-describedby': 'graph-desc',
	});
	const titleEl = el('title');
	titleEl.textContent = options.title;
	const descEl = el('desc');
	descEl.textContent = options.description;
	svg.append(titleEl, descEl);
	container.appendChild(svg);

	let current: ScatterState | null = null;
	let dragIndex: number | null = null;

	function toPixel(
		p: ScatterPoint,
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
	): ScatterPoint {
		return {
			x: cx + (px - VIEW_W / 2) / scale,
			y: cy - (py - VIEW_H / 2) / scale,
		};
	}

	function render(state: ScatterState): void {
		current = state;
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);

		const pts = state.points;
		let cx = 0;
		let cy = 0;
		let scale = 40;

		if (pts && pts.length > 0) {
			const xs = pts.map((p) => p.x);
			const ys = pts.map((p) => p.y);
			// Include the fitted line's extent at the x extremes so the
			// whole line stays in view when it extends beyond the points.
			if (state.slope !== null && state.intercept !== null) {
				ys.push(state.slope * Math.min(...xs) + state.intercept);
				ys.push(state.slope * Math.max(...xs) + state.intercept);
			}
			const minX = Math.min(...xs);
			const maxX = Math.max(...xs);
			const minY = Math.min(...ys);
			const maxY = Math.max(...ys);
			cx = (minX + maxX) / 2;
			cy = (minY + maxY) / 2;
			const spanX = Math.max(maxX - minX, 2);
			const spanY = Math.max(maxY - minY, 2);
			const span = Math.max(spanX, spanY);
			// Auto-fit: the whole span must be visible, so there is no
			// scale floor (same defect as slopeGraph: a floor of
			// 8 px/unit cropped wide spans). The 90 px/unit cap stays.
			scale = Math.min(
				(VIEW_W - PAD * 2) / span,
				(VIEW_H - PAD * 2) / span,
			);
			scale = Math.min(scale, 90);
		}

		const xMin = cx - (VIEW_W / 2 / scale) - 1;
		const xMax = cx + (VIEW_W / 2 / scale) + 1;
		const yMin = cy - (VIEW_H / 2 / scale) - 1;
		const yMax = cy + (VIEW_H / 2 / scale) + 1;
		const step = niceStep(Math.max(xMax - xMin, yMax - yMin));

		const g = el('g');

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
		// Tick labels. Their boxes are kept as keep-outs for the
		// best-fit label placed later.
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
			// Skip the topmost y tick: it would collide with the "y"
			// axis letter at the top of the axis. The gridline still draws.
			if (py < 29) continue;
			const tick = formatTick(gy);
			g.appendChild(text(origin.px + 5, py + 4, tick));
			placed.push(labelBox(origin.px + 5, py + 4, tick));
		}
		g.appendChild(text(VIEW_W - 14, origin.py - 8, 'x'));
		placed.push(labelBox(VIEW_W - 14, origin.py - 8, 'x'));
		g.appendChild(text(origin.px + 8, 16, 'y'));
		placed.push(labelBox(origin.px + 8, 16, 'y'));

		if (pts && pts.length > 0 && state.slope !== null && state.intercept !== null) {
			const m = state.slope;
			const b = state.intercept;
			// Best-fit line across the visible x-range.
			const p1 = { x: xMin, y: m * xMin + b };
			const p2 = { x: xMax, y: m * xMax + b };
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

			// Residual segments (vertical, actual to fitted).
			if (state.showResiduals) {
				for (const p of pts) {
					const fitted = m * p.x + b;
					if (Math.abs(fitted - p.y) < 1e-9) continue;
					const top = toPixel(p, scale, cx, cy);
					const bottom = toPixel({ x: p.x, y: fitted }, scale, cx, cy);
					g.appendChild(
						el('line', {
							x1: top.px,
							y1: top.py,
							x2: bottom.px,
							y2: bottom.py,
							stroke: COLORS.residual,
							'stroke-width': 1.5,
							'stroke-dasharray': '4 3',
						}),
					);
				}
			}

			// Best-fit label: the visible midpoint sits on a data point
			// whenever the points are collinear (regression, NumPy), so
			// the label lands exactly on that point's label. Try along
			// the line at the midpoint, 75% and 25%, above and below
			// it; the historical midpoint-above spot is tried first.
			const pointBoxes: LabelBox[] = pts.map((p, i) => {
				const q = toPixel(p, scale, cx, cy);
				return labelBox(
					q.px + 11,
					q.py - 10,
					fillScatterLabel(graphLabels.pointLabel, {
						n: String(i + 1),
						x: formatTick(p.x),
						y: formatTick(p.y),
					}),
				);
			});
			const mid = toPixel(
				{ x: (xMin + xMax) / 2, y: m * ((xMin + xMax) / 2) + b },
				scale,
				cx,
				cy,
			);
			const cands: LabelPlacement[] = [];
			for (const f of [0.5, 0.75, 0.25]) {
				const px = q1.px + f * (q2.px - q1.px);
				const py = q1.py + f * (q2.py - q1.py);
				if (f >= 0.5) {
					cands.push(
						labelPlacement(px + 10, py - 10, graphLabels.bestFitLabel, 'start'),
					);
					cands.push(
						labelPlacement(px + 10, py + 24, graphLabels.bestFitLabel, 'start'),
					);
				} else {
					cands.push(
						labelPlacement(px - 10, py - 10, graphLabels.bestFitLabel, 'end'),
					);
					cands.push(
						labelPlacement(px - 10, py + 24, graphLabels.bestFitLabel, 'end'),
					);
				}
			}
			cands.push(
				labelPlacement(mid.px - 10, mid.py - 10, graphLabels.bestFitLabel, 'end'),
			);
			cands.push(
				labelPlacement(mid.px - 10, mid.py + 24, graphLabels.bestFitLabel, 'end'),
			);
			const bestFitPlacement =
				firstClearPlacement(
					cands,
					[...placed, ...pointBoxes],
					VIEW_W,
					VIEW_H,
				) ??
				labelPlacement(mid.px + 10, mid.py - 10, graphLabels.bestFitLabel, 'start');
			g.appendChild(
				text(bestFitPlacement.x, bestFitPlacement.y, graphLabels.bestFitLabel, {
					fill: COLORS.line,
					'font-weight': '600',
					'text-anchor': bestFitPlacement.anchor,
				}),
			);
		}

		if (pts) {
			pts.forEach((p, i) => {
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
						? fillScatterLabel(graphLabels.pointAriaDraggable, {
								n: String(i + 1),
								x: formatTick(p.x),
								y: formatTick(p.y),
							})
						: fillScatterLabel(graphLabels.pointAriaStatic, {
								n: String(i + 1),
								x: formatTick(p.x),
								y: formatTick(p.y),
							}),
					'aria-valuemin': state.draggable ? String(Math.floor(xMin) - 1) : undefined,
					'aria-valuemax': state.draggable ? String(Math.ceil(xMax) + 1) : undefined,
					'aria-valuenow': state.draggable ? String(p.x) : undefined,
					'aria-valuetext': state.draggable
						? fillScatterLabel(graphLabels.pointValueText, {
								x: formatTick(p.x),
								y: formatTick(p.y),
							})
						: undefined,
					'data-point': String(i),
				} as Record<string, string | number>);
				g.appendChild(circle);
				g.appendChild(
					text(
						q.px + 11,
						q.py - 10,
						fillScatterLabel(graphLabels.pointLabel, {
							n: String(i + 1),
							x: formatTick(p.x),
							y: formatTick(p.y),
						}),
						{
							'font-weight': '600',
							fill: COLORS.label,
						},
					),
				);

				if (state.draggable) {
					circle.addEventListener('pointerdown', (ev) => {
						ev.preventDefault();
						dragIndex = i;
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
						callbacks.onPointChange(i, {
							x: Math.round(nx * 10) / 10,
							y: Math.round(ny * 10) / 10,
						});
					});
				}
			});
		}

		if (!pts || pts.length === 0) {
			g.appendChild(
				text(VIEW_W / 2, VIEW_H / 2, graphLabels.emptyText, {
					'text-anchor': 'middle',
					fill: COLORS.label,
					'font-size': 14,
				}),
			);
		}

		svg.appendChild(g);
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
		return Math.round(v * 10) / 10;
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

	return {
		render,
		destroy() {
			svg.remove();
		},
	};
}
