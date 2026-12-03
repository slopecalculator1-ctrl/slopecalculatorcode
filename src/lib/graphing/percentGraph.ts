/**
 * percentGraph.ts — interactive slope triangle (SVG + TypeScript).
 * Used by the Slope Percentage calculator; the Rise Over Run calculator
 * reuses the same renderer through triangleGraph.ts with different labels.
 *
 * The triangle is drawn from one shared state: the endpoint (run, rise)
 * measured from the origin. Horizontal change is the run, vertical change
 * is the rise, and the hypotenuse is the line itself. Equal X/Y scaling
 * is always used so the triangle is geometrically accurate, including
 * for negative rise or run (signed direction).
 *
 * Interaction: the endpoint is draggable (pointer, mouse + touch) and
 * keyboard-operable (arrow keys move it 1 unit, Shift = 0.1).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 640;
const VIEW_H = 360;
const PAD = 48;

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

export interface TriangleEndpoint {
	run: number;
	rise: number;
}

export interface TriangleState {
	/** Endpoint (run, rise) from the origin, or null when no triangle is defined. */
	endpoint: TriangleEndpoint | null;
	/** Label shown near the hypotenuse, e.g. "25%" or "m = 3/4". */
	hypotenuseLabel: string | null;
	/** Whether the endpoint can be dragged / moved with the keyboard. */
	draggable: boolean;
}

export interface TriangleCallbacks {
	onEndpointChange: (endpoint: TriangleEndpoint) => void;
}

/**
 * Localisable labels for the triangle graph. Templates use
 * {placeholders} filled with the formatted run / rise values.
 * Every field is optional and defaults to the English string the
 * graph used before i18n, so existing callers that pass nothing
 * (e.g. the Rise Over Run graph, QGIS) render exactly as before.
 */
export interface TriangleLabels {
	/** Template with a {run} placeholder. Default: "Run: {run}". */
	runLabel?: string;
	/** Template with a {rise} placeholder. Default: "Rise: {rise}". */
	riseLabel?: string;
	/** Origin point label. Default: "O (0, 0)". */
	originLabel?: string;
	/** Text shown when no triangle is defined. Default:
	 *  "Enter values to draw the slope triangle." */
	emptyText?: string;
	/** Template with {run} {rise}; draggable endpoint aria-label. */
	endpointAriaDraggable?: string;
	/** Template with {run} {rise}; static endpoint aria-label. */
	endpointAriaStatic?: string;
	/** Template with {run} {rise}; draggable endpoint aria-valuetext. */
	endpointValueText?: string;
}

const DEFAULT_LABELS: Required<TriangleLabels> = {
	runLabel: 'Run: {run}',
	riseLabel: 'Rise: {rise}',
	originLabel: 'O (0, 0)',
	emptyText: 'Enter values to draw the slope triangle.',
	endpointAriaDraggable:
		'Triangle endpoint at run {run}, rise {rise}. Use arrow keys to move it.',
	endpointAriaStatic: 'Triangle endpoint at run {run}, rise {rise}',
	endpointValueText: 'run {run}, rise {rise}',
};

function fillLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

export interface TriangleGraph {
	render(state: TriangleState): void;
	destroy(): void;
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

function niceStep(range: number, targetCount = 8): number {
	if (!isFinite(range) || range <= 0) return 1;
	const raw = range / targetCount;
	const mag = Math.pow(10, Math.floor(Math.log10(raw)));
	for (const m of [1, 2, 5, 10]) {
		if (raw <= m * mag) return m * mag;
	}
	return 10 * mag;
}

export function createTriangleGraph(
	container: HTMLElement,
	callbacks: TriangleCallbacks,
	options: { title: string; description: string; labels?: TriangleLabels },
): TriangleGraph {
	const svg = el('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': options.title,
		'aria-describedby': 'graph-desc',
	});
	const labels: Required<TriangleLabels> = {
		...DEFAULT_LABELS,
		...options.labels,
	};
	const titleEl = el('title');
	titleEl.textContent = options.title;
	const descEl = el('desc');
	descEl.textContent = options.description;
	svg.append(titleEl, descEl);
	container.appendChild(svg);

	let current: TriangleState | null = null;
	let dragging = false;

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

	function render(state: TriangleState): void {
		current = state;
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);

		const ep = state.endpoint;
		let cx = 0;
		let cy = 0;
		let scale = 40;
		if (ep) {
			const xs = [0, ep.run];
			const ys = [0, ep.rise];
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
				el('line', { x1: px, y1: 0, x2: px, y2: VIEW_H, stroke: COLORS.grid, 'stroke-width': 1 }),
			);
		}
		for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
			const { py } = toPixel({ x: 0, y: gy }, scale, cx, cy);
			g.appendChild(
				el('line', { x1: 0, y1: py, x2: VIEW_W, y2: py, stroke: COLORS.grid, 'stroke-width': 1 }),
			);
		}

		const origin = toPixel({ x: 0, y: 0 }, scale, cx, cy);
		g.appendChild(
			el('line', { x1: 0, y1: origin.py, x2: VIEW_W, y2: origin.py, stroke: COLORS.axis, 'stroke-width': 1.5 }),
		);
		g.appendChild(
			el('line', { x1: origin.px, y1: 0, x2: origin.px, y2: VIEW_H, stroke: COLORS.axis, 'stroke-width': 1.5 }),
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

		if (ep) {
			const o = toPixel({ x: 0, y: 0 }, scale, cx, cy);
			const corner = toPixel({ x: ep.run, y: 0 }, scale, cx, cy);
			const end = toPixel({ x: ep.run, y: ep.rise }, scale, cx, cy);

			// Run (horizontal) and rise (vertical) legs.
			g.appendChild(
				el('line', { x1: o.px, y1: o.py, x2: corner.px, y2: corner.py, stroke: COLORS.changeX, 'stroke-width': 2, 'stroke-dasharray': '5 4' }),
			);
			g.appendChild(
				el('line', { x1: corner.px, y1: corner.py, x2: end.px, y2: end.py, stroke: COLORS.changeY, 'stroke-width': 2, 'stroke-dasharray': '5 4' }),
			);
			// Hypotenuse: the line itself.
			g.appendChild(
				el('line', { x1: o.px, y1: o.py, x2: end.px, y2: end.py, stroke: COLORS.line, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
			);

			// Origin dot.
			g.appendChild(
				el('circle', { cx: o.px, cy: o.py, r: 5, fill: COLORS.point, stroke: '#ffffff', 'stroke-width': 2 }),
			);
			g.appendChild(text(o.px + 9, o.py + 15, labels.originLabel, { 'font-weight': '600' }));

			// Leg labels.
			const midRun = text(
				(o.px + corner.px) / 2,
				o.py + (ep.rise >= 0 ? 22 : -10),
				fillLabel(labels.runLabel, { run: formatTick(ep.run) }),
				{ fill: COLORS.changeX, 'text-anchor': 'middle' },
			);
			const midRise = text(
				corner.px + 8,
				(corner.py + end.py) / 2 + 4,
				fillLabel(labels.riseLabel, { rise: formatTick(ep.rise) }),
				{ fill: COLORS.changeY },
			);
			g.append(midRun, midRise);

			// Hypotenuse label.
			if (state.hypotenuseLabel !== null) {
				const mid = { px: (o.px + end.px) / 2, py: (o.py + end.py) / 2 };
				g.appendChild(
					text(mid.px + 10, mid.py - 10, state.hypotenuseLabel, { fill: COLORS.line, 'font-weight': '600' }),
				);
			}

			// Draggable endpoint.
			const circle = el('circle', {
				cx: end.px,
				cy: end.py,
				r: 8,
				fill: COLORS.pointFill,
				stroke: COLORS.point,
				'stroke-width': 3,
				style: state.draggable ? 'cursor: grab; touch-action: none;' : '',
				tabindex: state.draggable ? '0' : '-1',
				role: state.draggable ? 'slider' : undefined,
				'aria-label': state.draggable
					? fillLabel(labels.endpointAriaDraggable, { run: formatTick(ep.run), rise: formatTick(ep.rise) })
					: fillLabel(labels.endpointAriaStatic, { run: formatTick(ep.run), rise: formatTick(ep.rise) }),
				'aria-valuemin': state.draggable ? String(Math.floor(xMin) - 1) : undefined,
				'aria-valuemax': state.draggable ? String(Math.ceil(xMax) + 1) : undefined,
				'aria-valuenow': state.draggable ? String(ep.run) : undefined,
				'aria-valuetext': state.draggable
					? fillLabel(labels.endpointValueText, { run: formatTick(ep.run), rise: formatTick(ep.rise) })
					: undefined,
			} as Record<string, string | number>);
			g.appendChild(circle);
			g.appendChild(
				text(end.px + 11, end.py - 10, `(${formatTick(ep.run)}, ${formatTick(ep.rise)})`, { 'font-weight': '600' }),
			);

			if (state.draggable) {
				circle.addEventListener('pointerdown', (ev) => {
					ev.preventDefault();
					dragging = true;
					(circle as SVGCircleElement).setPointerCapture(ev.pointerId);
				});
				circle.addEventListener('keydown', (ev) => {
					const stepKey = ev.shiftKey ? 0.1 : 1;
					let run = ep.run;
					let rise = ep.rise;
					if (ev.key === 'ArrowLeft') run -= stepKey;
					else if (ev.key === 'ArrowRight') run += stepKey;
					else if (ev.key === 'ArrowUp') rise += stepKey;
					else if (ev.key === 'ArrowDown') rise -= stepKey;
					else return;
					ev.preventDefault();
					callbacks.onEndpointChange({
						run: Math.round(run * 10) / 10,
						rise: Math.round(rise * 10) / 10,
					});
				});
			}
		} else {
			g.appendChild(
				text(VIEW_W / 2, VIEW_H / 2, labels.emptyText, {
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
		return Math.round(v * 2) / 2;
	}

	svg.addEventListener('pointermove', (ev) => {
		if (!dragging || !current?.endpoint) return;
		const scale = Number(svg.dataset.scale ?? 40);
		const cx = Number(svg.dataset.cx ?? 0);
		const cy = Number(svg.dataset.cy ?? 0);
		const { px, py } = svgPoint(ev);
		const m = toMath(px, py, scale, cx, cy);
		callbacks.onEndpointChange({ run: snap(m.x), rise: snap(m.y) });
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

/**
 * Labels for the percent-page triangle. All optional: title and
 * description default to the English strings, and the leg / endpoint
 * labels default via TriangleLabels. Callers that pass nothing (e.g.
 * QGIS) render exactly as before.
 */
export interface PercentGraphLabels extends TriangleLabels {
	title?: string;
	description?: string;
}

/** Percent-page wrapper: same triangle, percent-focused accessible text. */
export function createPercentGraph(
	container: HTMLElement,
	callbacks: TriangleCallbacks,
	labels: PercentGraphLabels = {},
): TriangleGraph {
	return createTriangleGraph(container, callbacks, {
		title: labels.title ?? 'Slope percentage triangle',
		description:
			labels.description ??
			'Interactive slope triangle. Drag the endpoint to change the rise and run; the slope percentage updates with it.',
		labels,
	});
}
