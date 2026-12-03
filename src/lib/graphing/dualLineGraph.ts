/**
 * dualLineGraph.ts — two-line Cartesian graph (SVG + TypeScript).
 * Used by the Desmos Slope Calculator's parallel/perpendicular mode.
 *
 * Renders the given (reference) line as a dashed line and the calculated
 * new line as a solid line through a draggable point, with a right-angle
 * marker at the intersection when the lines are perpendicular. Equal X/Y
 * scaling is always used so the right angle is geometrically accurate.
 * The math engine remains the source of truth: this module only converts
 * numbers to pixels. The point is draggable (pointer, mouse + touch) and
 * keyboard-operable (arrow keys move it 1 unit, Shift = 0.1).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 640;
const VIEW_H = 360;
const PAD = 44;

const COLORS = {
	grid: '#e2e8f0',
	axis: '#475569',
	given: '#7c3aed',
	result: '#4f46e5',
	point: '#4f46e5',
	pointFill: '#ffffff',
	marker: '#dc2626',
	label: '#475569',
};

export interface DualLinePoint {
	x: number;
	y: number;
}

export interface DualLineSpec {
	/** Slope of the line, or null when the line is vertical. */
	slope: number | null;
	/** True when the line is vertical (slope is null). */
	isVertical: boolean;
	/** A point the line passes through (used to place vertical lines). */
	anchor: DualLinePoint;
}

export interface DualLineState {
	/** The point the new line passes through, or null when unset. */
	point: DualLinePoint | null;
	/** The reference (given) line, or null when unset. */
	given: DualLineSpec | null;
	/** The calculated new line, or null when unset. */
	result: DualLineSpec | null;
	/** Draw a right-angle marker at the intersection (perpendicular mode). */
	perpendicular: boolean;
	/** Whether the point can be dragged / moved with the keyboard. */
	draggable: boolean;
}

export interface DualLineCallbacks {
	onPointChange: (point: DualLinePoint) => void;
}

export interface DualLineGraph {
	render(state: DualLineState): void;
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

/** y value of a line spec at x, or null for a vertical line. */
function yAt(spec: DualLineSpec, x: number): number | null {
	if (spec.isVertical || spec.slope === null) return null;
	return spec.slope * (x - spec.anchor.x) + spec.anchor.y;
}

/**
 * Localisable labels for the dual-line graph, beyond the title/description
 * the caller already passes in `options`. Templates use {placeholders}.
 * Every field is optional and defaults to the English string the graph
 * used before i18n, so existing callers that pass nothing render exactly
 * as before.
 */
export interface DualLineGraphLabels {
	/** Legend for the given line. Default: "Given line (dashed)". */
	givenLabel?: string;
	/** Legend for the new line. Default: "New line (solid)". */
	resultLabel?: string;
	/** Template with {x} {y}; draggable point aria-label. */
	pointAriaDraggable?: string;
	/** Template with {x} {y}; static point aria-label. */
	pointAriaStatic?: string;
	/** Template with {x} {y}; draggable point aria-valuetext. */
	pointValueText?: string;
	/** Template with {x} {y}; visible point label. */
	pointLabel?: string;
	/** Text shown when no point is defined. */
	emptyText?: string;
}

const DEFAULT_DUAL_LABELS: Required<DualLineGraphLabels> = {
	givenLabel: 'Given line (dashed)',
	resultLabel: 'New line (solid)',
	pointAriaDraggable:
		'Point at ({x}, {y}). Use arrow keys to move it.',
	pointAriaStatic: 'Point at ({x}, {y})',
	pointValueText: '({x}, {y})',
	pointLabel: 'P ({x}, {y})',
	emptyText: 'Enter a slope and a point to draw the lines.',
};

function fillDualLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

export function createDualLineGraph(
	container: HTMLElement,
	callbacks: DualLineCallbacks,
	options: { title: string; description: string; labels?: DualLineGraphLabels },
): DualLineGraph {
	const graphLabels: Required<DualLineGraphLabels> = {
		...DEFAULT_DUAL_LABELS,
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

	let current: DualLineState | null = null;
	let dragging = false;

	function toPixel(
		p: DualLinePoint,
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
	): DualLinePoint {
		return {
			x: cx + (px - VIEW_W / 2) / scale,
			y: cy - (py - VIEW_H / 2) / scale,
		};
	}

	function render(state: DualLineState): void {
		current = state;
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);

		const pt = state.point;
		let cx = 0;
		let cy = 0;
		let scale = 40;

		if (pt) {
			const xs = [pt.x];
			const ys = [pt.y];
			// Keep the intersection of the two lines in view as well.
			if (state.given && state.result) {
				const g = state.given;
				const r = state.result;
				if (!g.isVertical && !r.isVertical && g.slope !== null && r.slope !== null && g.slope !== r.slope) {
					const xi =
						(g.slope * g.anchor.x - r.slope * r.anchor.x - g.anchor.y + r.anchor.y) /
						(g.slope - r.slope);
					xs.push(xi);
					ys.push(g.slope * (xi - g.anchor.x) + g.anchor.y);
				}
			}
			const minX = Math.min(...xs);
			const maxX = Math.max(...xs);
			const minY = Math.min(...ys);
			const maxY = Math.max(...ys);
			cx = (minX + maxX) / 2;
			cy = (minY + maxY) / 2;
			const span = Math.max(maxX - minX, maxY - minY, 2);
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

		/** Draw one line across the visible range. */
		function drawLine(
			spec: DualLineSpec,
			color: string,
			width: number,
			dashed: boolean,
		): void {
			if (spec.isVertical || spec.slope === null) {
				const q = toPixel(spec.anchor, scale, cx, cy);
				g.appendChild(
					el('line', {
						x1: q.px,
						y1: 8,
						x2: q.px,
						y2: VIEW_H - 8,
						stroke: color,
						'stroke-width': width,
						'stroke-linecap': 'round',
						'stroke-dasharray': dashed ? '7 5' : undefined,
					}),
				);
				return;
			}
			const p1 = { x: xMin, y: (yAt(spec, xMin) as number) };
			const p2 = { x: xMax, y: (yAt(spec, xMax) as number) };
			const q1 = toPixel(p1, scale, cx, cy);
			const q2 = toPixel(p2, scale, cx, cy);
			g.appendChild(
				el('line', {
					x1: q1.px,
					y1: q1.py,
					x2: q2.px,
					y2: q2.py,
					stroke: color,
					'stroke-width': width,
					'stroke-linecap': 'round',
					'stroke-dasharray': dashed ? '7 5' : undefined,
				}),
			);
		}

		if (state.given) drawLine(state.given, COLORS.given, 2, true);
		if (state.result) drawLine(state.result, COLORS.result, 2.5, false);

		// Right-angle marker at the intersection (perpendicular mode).
		if (
			state.perpendicular &&
			state.given &&
			state.result &&
			pt
		) {
			const gv = state.given;
			const rv = state.result;
			let ix: number | null = null;
			let iy: number | null = null;
			if (!gv.isVertical && !rv.isVertical && gv.slope !== null && rv.slope !== null) {
				if (gv.slope !== rv.slope) {
					ix =
						(gv.slope * gv.anchor.x - rv.slope * rv.anchor.x - gv.anchor.y + rv.anchor.y) /
						(gv.slope - rv.slope);
					iy = gv.slope * (ix - gv.anchor.x) + gv.anchor.y;
				}
			} else if (gv.isVertical && !rv.isVertical && rv.slope !== null) {
				ix = gv.anchor.x;
				iy = rv.slope * (ix - rv.anchor.x) + rv.anchor.y;
			} else if (rv.isVertical && !gv.isVertical && gv.slope !== null) {
				ix = rv.anchor.x;
				iy = gv.slope * (ix - gv.anchor.x) + gv.anchor.y;
			}
			if (ix !== null && iy !== null) {
				// Unit vector along the given line (math coords, y up).
				const theta = gv.isVertical
					? Math.PI / 2
					: Math.atan(gv.slope as number);
				const ux = Math.cos(theta);
				const uy = Math.sin(theta);
				const vx = -uy;
				const vy = ux;
				const s = 0.55;
				const c0 = { x: ix, y: iy };
				const c1 = { x: ix + ux * s, y: iy + uy * s };
				const c2 = { x: ix + (ux + vx) * s, y: iy + (uy + vy) * s };
				const c3 = { x: ix + vx * s, y: iy + vy * s };
				const q0 = toPixel(c0, scale, cx, cy);
				const q1 = toPixel(c1, scale, cx, cy);
				const q2 = toPixel(c2, scale, cx, cy);
				const q3 = toPixel(c3, scale, cx, cy);
				g.appendChild(
					el('polyline', {
						points: `${q0.px},${q0.py} ${q1.px},${q1.py} ${q2.px},${q2.py} ${q3.px},${q3.py}`,
						fill: 'none',
						stroke: COLORS.marker,
						'stroke-width': 2,
					}),
				);
			}
		}

		if (pt) {
			const q = toPixel(pt, scale, cx, cy);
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
					? fillDualLabel(graphLabels.pointAriaDraggable, {
							x: formatTick(pt.x),
							y: formatTick(pt.y),
						})
					: fillDualLabel(graphLabels.pointAriaStatic, {
							x: formatTick(pt.x),
							y: formatTick(pt.y),
						}),
				'aria-valuemin': state.draggable ? String(Math.floor(xMin) - 1) : undefined,
				'aria-valuemax': state.draggable ? String(Math.ceil(xMax) + 1) : undefined,
				'aria-valuenow': state.draggable ? String(pt.x) : undefined,
				'aria-valuetext': state.draggable
					? fillDualLabel(graphLabels.pointValueText, {
							x: formatTick(pt.x),
							y: formatTick(pt.y),
						})
					: undefined,
			} as Record<string, string | number>);
			g.appendChild(circle);
			g.appendChild(
				text(
					q.px + 11,
					q.py - 10,
					fillDualLabel(graphLabels.pointLabel, {
						x: formatTick(pt.x),
						y: formatTick(pt.y),
					}),
					{
					'font-weight': '600',
					fill: COLORS.label,
				}),
			);
			if (state.given) {
				g.appendChild(
					text(16, 24, graphLabels.givenLabel, { fill: COLORS.given, 'font-weight': '600' }),
				);
			}
			if (state.result) {
				g.appendChild(
					text(16, 42, graphLabels.resultLabel, { fill: COLORS.result, 'font-weight': '600' }),
				);
			}

			if (state.draggable) {
				circle.addEventListener('pointerdown', (ev) => {
					ev.preventDefault();
					dragging = true;
					(circle as SVGCircleElement).setPointerCapture(ev.pointerId);
				});
				circle.addEventListener('keydown', (ev) => {
					const stepKey = ev.shiftKey ? 0.1 : 1;
					let nx = pt.x;
					let ny = pt.y;
					if (ev.key === 'ArrowLeft') nx -= stepKey;
					else if (ev.key === 'ArrowRight') nx += stepKey;
					else if (ev.key === 'ArrowUp') ny += stepKey;
					else if (ev.key === 'ArrowDown') ny -= stepKey;
					else return;
					ev.preventDefault();
					callbacks.onPointChange({
						x: Math.round(nx * 10) / 10,
						y: Math.round(ny * 10) / 10,
					});
				});
			}
		}

		if (!pt) {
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
		if (!dragging || !current?.point) return;
		const scale = Number(svg.dataset.scale ?? 40);
		const cx = Number(svg.dataset.cx ?? 0);
		const cy = Number(svg.dataset.cy ?? 0);
		const { px, py } = svgPoint(ev);
		const m = toMath(px, py, scale, cx, cy);
		callbacks.onPointChange({ x: snap(m.x), y: snap(m.y) });
	});

	svg.addEventListener('pointerup', () => {
		dragging = false;
	});

	return {
		render,
		destroy() {
			svg.remove();
		},
	};
}
