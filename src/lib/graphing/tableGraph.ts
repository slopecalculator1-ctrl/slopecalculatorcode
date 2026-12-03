/**
 * tableGraph.ts — interactive Cartesian graph for the slope-from-table
 * page (P02).
 *
 * Built on the same lightweight SVG + TypeScript pattern as slopeGraph.ts
 * (no external graphing library, equal X/Y scaling so geometric angles
 * are accurate), extended for table data:
 * - plots EVERY table point (not just the selected pair),
 * - joins consecutive points with a light polyline in row order — this
 *   shows the shape of the data without claiming a single straight
 *   line through non-collinear points,
 * - draws the extended line through the selected pair ONLY when the
 *   table is collinear (otherwise only the segment between the two
 *   selected points, plus the rise/run triangle),
 * - click a plotted point to select it; click empty space to add a
 *   point; drag any point to move it; arrow keys move the focused
 *   point (1 unit, Shift = 0.1).
 *
 * Math stays independent of rendering: this module only converts
 * numbers to pixels. The math engine remains the source of truth.
 */

export interface TableGraphPoint {
	x: number;
	y: number;
}

export type TableGraphKind = 'line' | 'vertical' | 'horizontal' | 'none';

export interface TableGraphState {
	/** All table points, in row order. */
	points: TableGraphPoint[];
	/** Row indices of the selected pair (Point A, Point B), or null. */
	selected: [number, number] | null;
	/** True when the table is collinear: the extended line is drawn. */
	extendedLine: boolean;
	/** Kind of the selected pair's slope. */
	kind: TableGraphKind;
	/** Exact slope text for the selected pair, e.g. "2", "3/4". Null when undefined. */
	slopeLabel: string | null;
	/** Rise/run values for the triangle labels (null when not applicable). */
	rise: number | null;
	run: number | null;
	/** Whether points can be dragged / placed / selected. */
	draggable: boolean;
	/** Whether a click on empty graph space adds a point. */
	clickToAdd: boolean;
}

export interface TableGraphCallbacks {
	onPointChange: (rowIndex: number, point: TableGraphPoint) => void;
	onPointSelect: (rowIndex: number) => void;
	onPointAdd: (point: TableGraphPoint) => void;
}

export interface TableGraph {
	render(state: TableGraphState): void;
	zoomIn(): void;
	zoomOut(): void;
	resetView(): void;
	destroy(): void;
}

/**
 * Optional labels for the table graph's user-facing strings. All
 * fields are optional; omitted fields fall back to the pre-i18n
 * English text, so existing callers that pass nothing see no change.
 * `{run}` / `{rise}` are the formatted values; `{n}` the row number;
 * `{x}` / `{y}` the point coordinates; `{tag}` the A/B tag.
 * `{selected}` in pointAriaDraggable is filled with the
 * pointSelectedSuffix template (or nothing when not selected).
 */
export interface TableGraphLabels {
	ariaLabel?: string;
	title?: string;
	description?: string;
	runLabel?: string;
	riseLabel?: string;
	slopeLabel?: string;
	undefinedSlope?: string;
	pointAriaDraggable?: string;
	pointAriaStatic?: string;
	pointSelectedSuffix?: string;
	emptyText?: string;
}

const DEFAULT_LABELS: Required<TableGraphLabels> = {
	ariaLabel: 'Interactive coordinate graph of the table',
	title: 'Table graph',
	description:
		'Interactive graph showing every point from the table. Drag a point to change it, click a point to select it, or click empty space to add a point. Use the arrow keys when a point is focused.',
	runLabel: 'Run: {run}',
	riseLabel: 'Rise: {rise}',
	slopeLabel: 'm = {slope}',
	undefinedSlope: 'Undefined slope',
	pointAriaDraggable:
		'Row {n} at ({x}, {y}){selected}. Use arrow keys to move it, Enter to select it.',
	pointAriaStatic: 'Row {n} at ({x}, {y})',
	pointSelectedSuffix: ', selected as Point {tag}',
	emptyText: 'Enter points in the table to draw them.',
};

function fillLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 640;
const VIEW_H = 360;
const PAD = 44;

const COLORS = {
	grid: '#e2e8f0',
	axis: '#475569',
	line: '#4f46e5',
	segment: '#4f46e5',
	polyline: '#94a3b8',
	point: '#4f46e5',
	pointOther: '#64748b',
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

export function createTableGraph(
	container: HTMLElement,
	callbacks: TableGraphCallbacks,
	labels: TableGraphLabels = {},
): TableGraph {
	const L: Required<TableGraphLabels> = { ...DEFAULT_LABELS, ...labels };
	const svg = el('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': L.ariaLabel,
		'aria-describedby': 'tg-graph-desc',
	});
	const titleEl = el('title');
	titleEl.textContent = L.title;
	const descEl = el('desc');
	descEl.textContent = L.description;
	svg.append(titleEl, descEl);
	container.appendChild(svg);

	let current: TableGraphState | null = null;
	/** null = auto-fit; otherwise a fixed scale (px per unit) and center. */
	let userView: { scale: number; cx: number; cy: number } | null = null;
	let dragIndex: number | null = null;
	let dragMoved = false;
	let dragStartPx = 0;
	let dragStartPy = 0;

	function toPixel(
		p: TableGraphPoint,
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
	): TableGraphPoint {
		return {
			x: cx + (px - VIEW_W / 2) / scale,
			y: cy - (py - VIEW_H / 2) / scale,
		};
	}

	function render(state: TableGraphState): void {
		current = state;
		// Clear previous frame (keep title/desc).
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);

		const pts = state.points;
		let cx = 0;
		let cy = 0;
		let scale = 40;

		if (pts.length > 0) {
			const xs = pts.map((p) => p.x);
			const ys = pts.map((p) => p.y);
			const minX = Math.min(...xs);
			const maxX = Math.max(...xs);
			const minY = Math.min(...ys);
			const maxY = Math.max(...ys);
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

		const sel = state.selected;
		const a = sel !== null ? pts[sel[0]] : undefined;
		const b = sel !== null ? pts[sel[1]] : undefined;

		// Polyline through consecutive points in row order. This shows
		// the shape of the data; it is NOT a claim that one straight
		// line fits non-collinear points.
		if (pts.length >= 2) {
			const d = pts
				.map((p, i) => {
					const q = toPixel(p, scale, cx, cy);
					return `${i === 0 ? 'M' : 'L'}${q.px.toFixed(1)},${q.py.toFixed(1)}`;
				})
				.join(' ');
			g.appendChild(
				el('path', {
					d,
					fill: 'none',
					stroke: COLORS.polyline,
					'stroke-width': 1.5,
				}),
			);
		}

		if (a && b && state.kind !== 'none') {
			const pa = toPixel(a, scale, cx, cy);
			const pb = toPixel(b, scale, cx, cy);
			const dx = b.x - a.x;
			const dy = b.y - a.y;

			if (state.kind === 'vertical') {
				if (state.extendedLine) {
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
					g.appendChild(
						el('line', {
							x1: pa.px,
							y1: pa.py,
							x2: pb.px,
							y2: pb.py,
							stroke: COLORS.segment,
							'stroke-width': 2.5,
							'stroke-linecap': 'round',
						}),
					);
				}
			} else if (state.extendedLine) {
				// Collinear table: the line through the selected pair is
				// the line through every point — extend it to the edges.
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
			} else {
				// Non-collinear table: draw only the segment between the
				// two selected points — never a full line through them.
				g.appendChild(
					el('line', {
						x1: pa.px,
						y1: pa.py,
						x2: pb.px,
						y2: pb.py,
						stroke: COLORS.segment,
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
				g.appendChild(
					text(
						(pa.px + corner.px) / 2,
						pa.py + 26,
						fillLabel(L.runLabel, { run: formatTick(state.run) }),
						{ fill: COLORS.changeX, 'text-anchor': 'middle' },
					),
				);
				g.appendChild(
					text(
						corner.px + 8,
						(corner.py + pb.py) / 2 + 4,
						fillLabel(L.riseLabel, { rise: formatTick(state.rise) }),
						{ fill: COLORS.changeY },
					),
				);
			}

			// Slope label near the selected pair's midpoint.
			if (state.slopeLabel !== null) {
				const mid = toPixel(
					{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
					scale,
					cx,
					cy,
				);
				g.appendChild(
					text(mid.px + 10, mid.py - 10, fillLabel(L.slopeLabel, { slope: state.slopeLabel }), {
						fill: COLORS.line,
						'font-weight': '600',
					}),
				);
			} else if (state.kind === 'vertical') {
				const mid = toPixel(
					{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
					scale,
					cx,
					cy,
				);
				g.appendChild(
					text(mid.px + 10, mid.py - 10, L.undefinedSlope, {
						fill: COLORS.line,
						'font-weight': '600',
					}),
				);
			}
		}

		// Points. Selected points are larger, labelled A/B, and drawn last.
		pts.forEach((p, i) => {
			const isSel = sel !== null && (i === sel[0] || i === sel[1]);
			const q = toPixel(p, scale, cx, cy);
			const circle = el('circle', {
				cx: q.px,
				cy: q.py,
				r: isSel ? 8 : 6,
				fill: COLORS.pointFill,
				stroke: isSel ? COLORS.point : COLORS.pointOther,
				'stroke-width': 3,
				style: state.draggable ? 'cursor: grab; touch-action: none;' : '',
				tabindex: state.draggable ? '0' : '-1',
				role: state.draggable ? 'slider' : undefined,
				'aria-label': state.draggable
					? fillLabel(L.pointAriaDraggable, {
							n: String(i + 1),
							x: formatTick(p.x),
							y: formatTick(p.y),
							selected: isSel
								? fillLabel(L.pointSelectedSuffix, {
										tag: i === sel?.[0] ? 'A' : 'B',
									})
								: '',
						})
					: fillLabel(L.pointAriaStatic, {
							n: String(i + 1),
							x: formatTick(p.x),
							y: formatTick(p.y),
						}),
				'aria-valuemin': state.draggable ? String(Math.floor(xMin) - 1) : undefined,
				'aria-valuemax': state.draggable ? String(Math.ceil(xMax) + 1) : undefined,
				'aria-valuenow': state.draggable ? String(p.x) : undefined,
				'aria-valuetext': state.draggable
					? `(${formatTick(p.x)}, ${formatTick(p.y)})`
					: undefined,
				'data-row': String(i),
			} as Record<string, string | number>);
			g.appendChild(circle);
			if (isSel && sel !== null) {
				const tag = i === sel[0] ? 'A' : 'B';
				g.appendChild(
					text(
						q.px + 11,
						q.py - 10,
						`${tag} (${formatTick(p.x)}, ${formatTick(p.y)})`,
						{ 'font-weight': '600', fill: COLORS.label },
					),
				);
			}

			if (state.draggable) {
				circle.addEventListener('pointerdown', (ev) => {
					ev.preventDefault();
					dragIndex = i;
					dragMoved = false;
					dragStartPx = ev.clientX;
					dragStartPy = ev.clientY;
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
					else if (ev.key === 'Enter' || ev.key === ' ') {
						ev.preventDefault();
						callbacks.onPointSelect(i);
						return;
					} else return;
					ev.preventDefault();
					callbacks.onPointChange(i, {
						x: Math.round(nx * 10) / 10,
						y: Math.round(ny * 10) / 10,
					});
				});
				circle.addEventListener('click', () => {
					// A drag that moved the point must not also select it.
					if (dragMoved) return;
					callbacks.onPointSelect(i);
				});
			}
		});

		if (pts.length === 0) {
			g.appendChild(
				text(
					VIEW_W / 2,
					VIEW_H / 2,
					L.emptyText,
					{ 'text-anchor': 'middle', fill: COLORS.label, 'font-size': 14 },
				),
			);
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
		if (dragIndex === null || !current) return;
		if (
			Math.abs(ev.clientX - dragStartPx) > 3 ||
			Math.abs(ev.clientY - dragStartPy) > 3
		) {
			dragMoved = true;
		}
		const scale = Number(svg.dataset.scale ?? 40);
		const cx = Number(svg.dataset.cx ?? 0);
		const cy = Number(svg.dataset.cy ?? 0);
		const { px, py } = svgPoint(ev);
		const m = toMath(px, py, scale, cx, cy);
		callbacks.onPointChange(dragIndex, { x: snap(m.x), y: snap(m.y) });
	});

	svg.addEventListener('pointerup', () => {
		dragIndex = null;
		// Reset the drag flag after the click event fires.
		window.setTimeout(() => {
			dragMoved = false;
		}, 0);
	});

	svg.addEventListener('click', (ev) => {
		if (!current || !current.clickToAdd) return;
		if ((ev.target as Element).closest('circle')) return;
		if (dragMoved) return;
		const scale = Number(svg.dataset.scale ?? 40);
		const cx = Number(svg.dataset.cx ?? 0);
		const cy = Number(svg.dataset.cy ?? 0);
		const { px, py } = svgPoint(ev);
		const m = toMath(px, py, scale, cx, cy);
		callbacks.onPointAdd({ x: snap(m.x), y: snap(m.y) });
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
