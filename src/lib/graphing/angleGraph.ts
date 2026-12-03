/**
 * angleGraph.ts — interactive slope-angle viz (SVG + TypeScript).
 * A horizontal reference axis, a line through the origin at the signed
 * slope angle, and the angle arc between them. Equal X/Y scaling is
 * always used so the displayed angle is geometrically accurate.
 *
 * Two angle conventions are drawn and labelled together:
 * - Signed angle: arctan(m), range (-90, 90). Negative when the line falls.
 * - Inclination: the same line measured from the positive x-axis in
 *   [0, 180); for a falling line this is the signed angle + 180.
 * A vertical line has inclination 90 and no finite slope; it is drawn
 * vertical and labelled "Undefined slope", never given a large finite value.
 *
 * Interaction: the endpoint on the line is draggable (pointer, mouse +
 * touch) and keyboard-operable (arrow keys change the angle 1 degree,
 * Shift = 0.1 degrees).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 640;
const VIEW_H = 360;
const PAD = 48;
const LINE_LEN = 4.2; // math units from the origin to the drawn endpoint

const COLORS = {
	grid: '#e2e8f0',
	axis: '#475569',
	line: '#4f46e5',
	arc: '#7c3aed',
	point: '#4f46e5',
	pointFill: '#ffffff',
	label: '#475569',
};

export interface AngleState {
	/** Signed angle in degrees, (-90, 90). Null when the line is vertical. */
	signedDeg: number | null;
	/** Inclination in degrees, [0, 180). 90 when vertical. */
	inclinationDeg: number | null;
	/** Slope label, e.g. "1" or "1/2". Null when the slope is undefined. */
	slopeLabel: string | null;
	/** Whether the endpoint can be dragged / moved with the keyboard. */
	draggable: boolean;
}

export interface AngleCallbacks {
	/** Fired with the new signed angle in degrees, (-90, 90). */
	onAngleChange: (signedDeg: number) => void;
}

export interface AngleGraph {
	render(state: AngleState): void;
	destroy(): void;
}

/**
 * Optional labels for the graph's user-facing strings. All fields are
 * optional; omitted fields fall back to the pre-i18n English text, so
 * existing callers that pass nothing see no change. `{angle}` is the
 * formatted signed angle (e.g. "45°"), `{slope}` the slope label.
 */
export interface AngleGraphLabels {
	ariaLabel?: string;
	title?: string;
	description?: string;
	verticalTheta?: string;
	undefinedSlope?: string;
	originLabel?: string;
	thetaLabel?: string;
	slopeLabel?: string;
	endpointAriaDraggable?: string;
	endpointAriaStatic?: string;
}

const DEFAULT_LABELS: Required<AngleGraphLabels> = {
	ariaLabel: 'Interactive slope angle graph',
	title: 'Slope angle graph',
	description:
		'Interactive graph showing the slope line and its angle to the horizontal. Drag the endpoint to change the angle, or use the arrow keys when it is focused.',
	verticalTheta: 'θ = 90°',
	undefinedSlope: 'Undefined slope',
	originLabel: 'O (0, 0)',
	thetaLabel: 'θ = {angle}',
	slopeLabel: 'm = {slope}',
	endpointAriaDraggable:
		'Line endpoint at signed angle {angle}. Use arrow keys to change the angle.',
	endpointAriaStatic: 'Line endpoint at signed angle {angle}',
};

function fillLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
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

function formatDeg(n: number): string {
	const r = Math.round(n * 100) / 100;
	return `${Object.is(r, -0) ? '0' : r}°`;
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

/** SVG arc path from the +x axis to `angleRad` at radius `r` (px). */
function arcPath(
	ox: number,
	oy: number,
	r: number,
	angleRad: number,
): string {
	const ex = ox + r * Math.cos(angleRad);
	const ey = oy - r * Math.sin(angleRad);
	const largeArc = Math.abs(angleRad) > Math.PI / 2 ? 1 : 0;
	const sweep = angleRad >= 0 ? 1 : 0;
	return `M ${ox + r} ${oy} A ${r} ${r} 0 ${largeArc} ${sweep} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

export function createAngleGraph(
	container: HTMLElement,
	callbacks: AngleCallbacks,
	labels: AngleGraphLabels = {},
): AngleGraph {
	const L: Required<AngleGraphLabels> = { ...DEFAULT_LABELS, ...labels };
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

	let current: AngleState | null = null;
	let dragging = false;
	// Fixed view: the origin sits slightly left of center so the line and
	// arc have room; the scale is fixed so angles never distort.
	const scale = 52;
	const cx = 0.4;
	const cy = 0;

	function toPixel(p: { x: number; y: number }): { px: number; py: number } {
		return {
			px: VIEW_W / 2 + (p.x - cx) * scale,
			py: VIEW_H / 2 - (p.y - cy) * scale,
		};
	}

	function toMath(px: number, py: number): { x: number; y: number } {
		return {
			x: cx + (px - VIEW_W / 2) / scale,
			y: cy - (py - VIEW_H / 2) / scale,
		};
	}

	function render(state: AngleState): void {
		current = state;
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);

		const xMin = cx - VIEW_W / 2 / scale - 1;
		const xMax = cx + VIEW_W / 2 / scale + 1;
		const yMin = cy - VIEW_H / 2 / scale - 1;
		const yMax = cy + VIEW_H / 2 / scale + 1;
		const step = niceStep(Math.max(xMax - xMin, yMax - yMin));
		const g = el('g');

		for (let gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
			const { px } = toPixel({ x: gx, y: 0 });
			g.appendChild(
				el('line', { x1: px, y1: 0, x2: px, y2: VIEW_H, stroke: COLORS.grid, 'stroke-width': 1 }),
			);
		}
		for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
			const { py } = toPixel({ x: 0, y: gy });
			g.appendChild(
				el('line', { x1: 0, y1: py, x2: VIEW_W, y2: py, stroke: COLORS.grid, 'stroke-width': 1 }),
			);
		}

		const origin = toPixel({ x: 0, y: 0 });
		// Axes.
		g.appendChild(
			el('line', { x1: 0, y1: origin.py, x2: VIEW_W, y2: origin.py, stroke: COLORS.axis, 'stroke-width': 1.5 }),
		);
		g.appendChild(
			el('line', { x1: origin.px, y1: 0, x2: origin.px, y2: VIEW_H, stroke: COLORS.axis, 'stroke-width': 1.5 }),
		);
		for (let gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
			if (Math.abs(gx) < 1e-9) continue;
			const { px } = toPixel({ x: gx, y: 0 });
			g.appendChild(text(px + 3, origin.py + 15, formatTick(gx)));
		}
		for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
			if (Math.abs(gy) < 1e-9) continue;
			const { py } = toPixel({ x: 0, y: gy });
			g.appendChild(text(origin.px + 5, py + 4, formatTick(gy)));
		}
		g.appendChild(text(VIEW_W - 14, origin.py - 8, 'x'));
		g.appendChild(text(origin.px + 8, 16, 'y'));

		const signed = state.signedDeg;
		const inclination = state.inclinationDeg;
		if (signed === null || inclination === null) {
			// Vertical line: no finite slope, inclination 90.
			const top = toPixel({ x: 0, y: LINE_LEN });
			const bottom = toPixel({ x: 0, y: -LINE_LEN });
			g.appendChild(
				el('line', { x1: top.px, y1: top.py, x2: bottom.px, y2: bottom.py, stroke: COLORS.line, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
			);
			// Quarter-circle arc from the +x axis up to the vertical.
			g.appendChild(
				el('path', { d: arcPath(origin.px, origin.py, 56, Math.PI / 2), fill: 'none', stroke: COLORS.arc, 'stroke-width': 2 }),
			);
			g.appendChild(
				text(origin.px + 62, origin.py - 34, L.verticalTheta, { fill: COLORS.arc, 'font-weight': '600' }),
			);
			g.appendChild(
				text(top.px + 10, top.py + 4, L.undefinedSlope, { fill: COLORS.line, 'font-weight': '600' }),
			);
			g.appendChild(
				text(origin.px + 9, origin.py + 15, L.originLabel, { 'font-weight': '600' }),
			);
			svg.appendChild(g);
			return;
		}

		const rad = (signed * Math.PI) / 180;
		const dir = { x: Math.cos(rad), y: Math.sin(rad) };
		const p1 = toPixel({ x: -dir.x * LINE_LEN, y: -dir.y * LINE_LEN });
		const p2 = toPixel({ x: dir.x * LINE_LEN, y: dir.y * LINE_LEN });
		g.appendChild(
			el('line', { x1: p1.px, y1: p1.py, x2: p2.px, y2: p2.py, stroke: COLORS.line, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
		);

		// Angle arc from the +x axis to the line (short way, signed direction).
		if (Math.abs(signed) > 0.5) {
			g.appendChild(
				el('path', { d: arcPath(origin.px, origin.py, 56, rad), fill: 'none', stroke: COLORS.arc, 'stroke-width': 2 }),
			);
		}
		const arcLabelPos = toPixel({
			x: 1.35 * Math.cos(rad / 2),
			y: 1.35 * Math.sin(rad / 2),
		});
		g.appendChild(
			text(
				arcLabelPos.px + (signed < 0 ? -58 : 6),
				arcLabelPos.py + (signed < 0 ? 18 : -8),
				fillLabel(L.thetaLabel, { angle: formatDeg(signed) }),
				{ fill: COLORS.arc, 'font-weight': '600' },
			),
		);

		// Slope label near the line.
		if (state.slopeLabel !== null) {
			const mid = toPixel({ x: dir.x * 2.4, y: dir.y * 2.4 });
			g.appendChild(
				text(mid.px + 10, mid.py - 10, fillLabel(L.slopeLabel, { slope: state.slopeLabel }), { fill: COLORS.line, 'font-weight': '600' }),
			);
		}

		// Origin dot.
		g.appendChild(
			el('circle', { cx: origin.px, cy: origin.py, r: 5, fill: COLORS.point, stroke: '#ffffff', 'stroke-width': 2 }),
		);
		g.appendChild(text(origin.px + 9, origin.py + 15, L.originLabel, { 'font-weight': '600' }));

		// Draggable endpoint on the line.
		const end = toPixel({ x: dir.x * LINE_LEN, y: dir.y * LINE_LEN });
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
				? fillLabel(L.endpointAriaDraggable, { angle: formatDeg(signed) })
				: fillLabel(L.endpointAriaStatic, { angle: formatDeg(signed) }),
			'aria-valuemin': state.draggable ? '-89.9' : undefined,
			'aria-valuemax': state.draggable ? '89.9' : undefined,
			'aria-valuenow': state.draggable ? String(Math.round(signed * 10) / 10) : undefined,
			'aria-valuetext': state.draggable ? formatDeg(signed) : undefined,
		} as Record<string, string | number>);
		g.appendChild(circle);

		if (state.draggable) {
			circle.addEventListener('pointerdown', (ev) => {
				ev.preventDefault();
				dragging = true;
				(circle as SVGCircleElement).setPointerCapture(ev.pointerId);
			});
			circle.addEventListener('keydown', (ev) => {
				const stepKey = ev.shiftKey ? 0.1 : 1;
				let next = signed;
				if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') next += stepKey;
				else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') next -= stepKey;
				else return;
				ev.preventDefault();
				callbacks.onAngleChange(Math.round(Math.max(-89.9, Math.min(89.9, next)) * 10) / 10);
			});
		}

		svg.appendChild(g);
	}

	function svgPoint(ev: PointerEvent): { px: number; py: number } {
		const rect = svg.getBoundingClientRect();
		return {
			px: ((ev.clientX - rect.left) / rect.width) * VIEW_W,
			py: ((ev.clientY - rect.top) / rect.height) * VIEW_H,
		};
	}

	svg.addEventListener('pointermove', (ev) => {
		if (!dragging || current === null) return;
		const { px, py } = svgPoint(ev);
		const m = toMath(px, py);
		if (Math.abs(m.x) < 1e-6 && Math.abs(m.y) < 1e-6) return;
		let deg = (Math.atan2(m.y, m.x) * 180) / Math.PI;
		// The drawn line is undirected: dragging into the left half-plane
		// gives the same line as the mirrored angle in (-90, 90).
		if (deg > 90) deg -= 180;
		else if (deg < -90) deg += 180;
		deg = Math.max(-89.9, Math.min(89.9, Math.round(deg * 10) / 10));
		callbacks.onAngleChange(deg);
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
