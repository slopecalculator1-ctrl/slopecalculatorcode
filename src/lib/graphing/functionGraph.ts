/**
 * functionGraph.ts — interactive function graph for the rate-of-change
 * page (P10).
 *
 * Built on the same lightweight SVG + TypeScript pattern as slopeGraph.ts
 * (no external graphing library, equal X/Y scaling so geometric angles
 * are accurate), extended for functions:
 * - draws the sampled function curve, breaking the line at domain gaps
 *   (y: null) and at asymptote jumps — never joining across a
 *   discontinuity,
 * - draws the secant line through the two interval endpoints, with
 *   dashed Δx and Δy segments and a live average-rate label,
 * - the two endpoint points move along the curve: dragging (or the
 *   arrow keys) changes the endpoint's x, and y follows f(x).
 *   The caller validates the new x (f must be defined there) and
 *   re-renders; an invalid drag is simply not applied.
 *
 * Math stays independent of rendering: this module only converts
 * numbers to pixels. The math engine remains the source of truth.
 */

export interface FunctionGraphSample {
	x: number;
	/** Null marks an x where f is undefined (domain gap), not a zero. */
	y: number | null;
}

export interface FunctionGraphState {
	/** Sampled curve; null = no curve (two-points mode). */
	samples: FunctionGraphSample[] | null;
	/** Endpoints A (a, f(a)) and B (b, f(b)); null when not defined. */
	endpoints: [{ x: number; y: number }, { x: number; y: number }] | null;
	/** Average-rate label, e.g. "4". Null when not defined. */
	rateLabel: string | null;
	/** Whether the endpoint points can be dragged. */
	draggable: boolean;
}

export interface FunctionGraphCallbacks {
	/** The user moved endpoint `index` to a new x (y follows f). */
	onEndpointChange: (index: 0 | 1, x: number) => void;
}

export interface FunctionGraph {
	render(state: FunctionGraphState): void;
	zoomIn(): void;
	zoomOut(): void;
	resetView(): void;
	destroy(): void;
}

/**
 * Optional labels for the function graph's user-facing strings. All
 * fields are optional; omitted fields fall back to the pre-i18n
 * English text, so existing callers that pass nothing see no change.
 * `{rate}` is the average-rate label; `{tag}` the a/b tag; `{x}` /
 * `{y}` the endpoint coordinates.
 */
export interface FunctionGraphLabels {
	ariaLabel?: string;
	title?: string;
	description?: string;
	rateLabel?: string;
	endpointAriaDraggable?: string;
	endpointAriaStatic?: string;
	emptyText?: string;
}

const DEFAULT_LABELS: Required<FunctionGraphLabels> = {
	ariaLabel: 'Interactive function graph',
	title: 'Function graph',
	description:
		'Interactive graph showing the function and the secant line through the two interval endpoints. Drag an endpoint along the curve to change the interval, or use the arrow keys when a point is focused.',
	rateLabel: 'Average rate = {rate}',
	endpointAriaDraggable:
		'Endpoint {tag} at ({x}, {y}). Use arrow keys to move it along the curve.',
	endpointAriaStatic: 'Endpoint {tag} at ({x}, {y})',
	emptyText: 'Enter a function and interval to draw the graph.',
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
	curve: '#4f46e5',
	secant: '#7c3aed',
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

export function createFunctionGraph(
	container: HTMLElement,
	callbacks: FunctionGraphCallbacks,
	labels: FunctionGraphLabels = {},
): FunctionGraph {
	const L: Required<FunctionGraphLabels> = { ...DEFAULT_LABELS, ...labels };
	const svg = el('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': L.ariaLabel,
		'aria-describedby': 'rc-graph-desc',
	});
	const titleEl = el('title');
	titleEl.textContent = L.title;
	const descEl = el('desc');
	descEl.textContent = L.description;
	svg.append(titleEl, descEl);
	container.appendChild(svg);

	let current: FunctionGraphState | null = null;
	/** null = auto-fit; otherwise a fixed scale (px per unit) and center. */
	let userView: { scale: number; cx: number; cy: number } | null = null;
	let dragIndex: 0 | 1 | null = null;

	function toPixel(
		p: { x: number; y: number },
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
	): { x: number; y: number } {
		return {
			x: cx + (px - VIEW_W / 2) / scale,
			y: cy - (py - VIEW_H / 2) / scale,
		};
	}

	function render(state: FunctionGraphState): void {
		current = state;
		// Clear previous frame (keep title/desc).
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);

		const samples = state.samples;
		const ends = state.endpoints;

		// Fit the view to the curve + endpoints (ignoring absurd |y|).
		let cx = 0;
		let cy = 0;
		let scale = 40;
		const xs: number[] = [];
		const ys: number[] = [];
		if (samples) {
			for (const s of samples) {
				xs.push(s.x);
				if (s.y !== null && Number.isFinite(s.y) && Math.abs(s.y) <= 1e6) {
					ys.push(s.y);
				}
			}
		}
		if (ends) {
			xs.push(ends[0].x, ends[1].x);
			ys.push(ends[0].y, ends[1].y);
		}
		if (xs.length > 0) {
			const minX = Math.min(...xs);
			const maxX = Math.max(...xs);
			const minY = ys.length > 0 ? Math.min(...ys) : -1;
			const maxY = ys.length > 0 ? Math.max(...ys) : 1;
			cx = (minX + maxX) / 2;
			cy = (minY + maxY) / 2;
			const spanX = Math.max(maxX - minX, 4);
			const spanY = Math.max(maxY - minY, 2);
			const span = Math.max(spanX, spanY);
			scale = Math.min(
				(VIEW_W - PAD * 2) / span,
				(VIEW_H - PAD * 2) / span,
			);
			scale = Math.max(4, Math.min(scale, 90));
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

		// Function curve. Break the path at gaps (y null) and at jumps
		// larger than twice the visible y-range (asymptotes) — never
		// join across a discontinuity.
		if (samples && samples.length >= 2) {
			const ySpan = Math.max(yMax - yMin, 1);
			let d = '';
			let prev: FunctionGraphSample | null = null;
			const flush = () => {
				if (d !== '') {
					g.appendChild(
						el('path', {
							d,
							fill: 'none',
							stroke: COLORS.curve,
							'stroke-width': 2.5,
							'stroke-linecap': 'round',
						}),
					);
					d = '';
				}
			};
			for (const s of samples) {
				if (s.y === null || !Number.isFinite(s.y)) {
					flush();
					prev = null;
					continue;
				}
				if (
					prev !== null &&
					prev.y !== null &&
					Math.abs(s.y - prev.y) > 2 * ySpan
				) {
					flush();
					prev = null;
				}
				const q = toPixel({ x: s.x, y: s.y }, scale, cx, cy);
				d += `${d === '' ? 'M' : 'L'}${q.px.toFixed(1)},${q.py.toFixed(1)} `;
				prev = s;
			}
			flush();
		}

		if (ends) {
			const [pA, pB] = ends;
			const qa = toPixel(pA, scale, cx, cy);
			const qb = toPixel(pB, scale, cx, cy);

			// Secant line through the endpoints, extended to the edges.
			const dx = pB.x - pA.x;
			const dy = pB.y - pA.y;
			if (dx !== 0) {
				const t1 = (xMin - pA.x) / dx;
				const t2 = (xMax - pA.x) / dx;
				const q1 = toPixel(
					{ x: pA.x + dx * t1, y: pA.y + dy * t1 },
					scale,
					cx,
					cy,
				);
				const q2 = toPixel(
					{ x: pA.x + dx * t2, y: pA.y + dy * t2 },
					scale,
					cx,
					cy,
				);
				g.appendChild(
					el('line', {
						x1: q1.px,
						y1: q1.py,
						x2: q2.px,
						y2: q2.py,
						stroke: COLORS.secant,
						'stroke-width': 2,
						'stroke-dasharray': '7 4',
						'stroke-linecap': 'round',
					}),
				);
			}

			// Δx (horizontal) and Δy (vertical) segments.
			const corner = toPixel({ x: pB.x, y: pA.y }, scale, cx, cy);
			g.appendChild(
				el('line', {
					x1: qa.px,
					y1: qa.py,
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
					x2: qb.px,
					y2: qb.py,
					stroke: COLORS.changeY,
					'stroke-width': 2,
					'stroke-dasharray': '5 4',
				}),
			);
			g.appendChild(
				text(
					(qa.px + corner.px) / 2,
					qa.py + 26,
					`Δx = ${formatTick(dx)}`,
					{ fill: COLORS.changeX, 'text-anchor': 'middle' },
				),
			);
			g.appendChild(
				text(
					corner.px + 8,
					(corner.py + qb.py) / 2 + 4,
					`Δy = ${formatTick(dy)}`,
					{ fill: COLORS.changeY },
				),
			);

			// Average-rate label near the secant midpoint.
			if (state.rateLabel !== null) {
				const mid = toPixel(
					{ x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 },
					scale,
					cx,
					cy,
				);
				g.appendChild(
					text(mid.px + 10, mid.py - 10, fillLabel(L.rateLabel, { rate: state.rateLabel }), {
						fill: COLORS.secant,
						'font-weight': '600',
					}),
				);
			}

			// Endpoint points (draggable along the curve).
			([pA, pB] as const).forEach((p, i) => {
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
						? fillLabel(L.endpointAriaDraggable, {
								tag: i === 0 ? 'a' : 'b',
								x: formatTick(p.x),
								y: formatTick(p.y),
							})
						: fillLabel(L.endpointAriaStatic, {
								tag: i === 0 ? 'a' : 'b',
								x: formatTick(p.x),
								y: formatTick(p.y),
							}),
					'aria-valuemin': state.draggable ? String(Math.floor(xMin) - 1) : undefined,
					'aria-valuemax': state.draggable ? String(Math.ceil(xMax) + 1) : undefined,
					'aria-valuenow': state.draggable ? String(p.x) : undefined,
					'aria-valuetext': state.draggable
						? `(${formatTick(p.x)}, ${formatTick(p.y)})`
						: undefined,
					'data-endpoint': String(i),
				} as Record<string, string | number>);
				g.appendChild(circle);
				g.appendChild(
					text(
						q.px + 11,
						q.py - 10,
						`${i === 0 ? 'a' : 'b'} (${formatTick(p.x)}, ${formatTick(p.y)})`,
						{ 'font-weight': '600', fill: COLORS.label },
					),
				);

				if (state.draggable) {
					circle.addEventListener('pointerdown', (ev) => {
						ev.preventDefault();
						dragIndex = i as 0 | 1;
						(circle as SVGCircleElement).setPointerCapture(ev.pointerId);
					});
					circle.addEventListener('keydown', (ev) => {
						const stepKey = ev.shiftKey ? 0.1 : 1;
						let nx = p.x;
						if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') nx -= stepKey;
						else if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') nx += stepKey;
						else return;
						ev.preventDefault();
						callbacks.onEndpointChange(i as 0 | 1, Math.round(nx * 10) / 10);
					});
				}
			});
		}

		if (!samples && !ends) {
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
		return Math.round(v * 10) / 10;
	}

	svg.addEventListener('pointermove', (ev) => {
		if (dragIndex === null || !current?.endpoints) return;
		const scale = Number(svg.dataset.scale ?? 40);
		const cx = Number(svg.dataset.cx ?? 0);
		const cy = Number(svg.dataset.cy ?? 0);
		const { px, py } = svgPoint(ev);
		const m = toMath(px, py, scale, cx, cy);
		callbacks.onEndpointChange(dragIndex, snap(m.x));
	});

	svg.addEventListener('pointerup', () => {
		dragIndex = null;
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
