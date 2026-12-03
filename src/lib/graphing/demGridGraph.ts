/**
 * demGridGraph.ts — 3×3 DEM elevation grid visualizer (SVG + TypeScript).
 * Used by the QGIS Slope Calculator's Horn-algorithm mode.
 *
 * Renders the nine DEM cells as a grid shaded by relative elevation
 * (higher cells darker), with each cell's elevation labelled, the center
 * cell outlined, and an arrow from the center pointing in the aspect
 * direction (the downhill direction, clockwise from north). The math
 * engine remains the source of truth: this module only converts numbers
 * to pixels. The grid inputs are the keyboard alternative — the graph
 * itself is a read-only visualization.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 640;
const VIEW_H = 360;

const COLORS = {
	label: '#475569',
	centerStroke: '#4f46e5',
	arrow: '#dc2626',
	compass: '#475569',
};

export interface DemGridState {
	/** Nine elevations in row order: NW, N, NE, W, C, E, SW, S, SE. */
	values: number[] | null;
	/** Cell size in meters (shown in the caption, not drawn). */
	cellSize: number | null;
	/** Aspect in degrees clockwise from north, or null when flat/undefined. */
	aspectDeg: number | null;
}

export interface DemGridGraph {
	render(state: DemGridState): void;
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
		'font-size': 13,
		fill: COLORS.label,
		'font-family': 'Inter, system-ui, sans-serif',
		...attrs,
	});
	t.textContent = content;
	return t;
}

function formatTick(n: number): string {
	const r = Math.round(n * 100) / 100;
	return Object.is(r, -0) ? '0' : String(r);
}

/** Light indigo (#eef2ff) to deep indigo (#4f46e5) by normalized value. */
function shade(t: number): string {
	const lo = [238, 242, 255];
	const hi = [79, 70, 229];
	const c = lo.map((v, i) => Math.round(v + (hi[i] - v) * t));
	return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/**
 * Localisable labels for the DEM grid graph. Every field is optional and
 * defaults to the English string the graph used before i18n, so existing
 * callers that pass nothing render exactly as before. (Compass letters
 * and cell labels are symbols, not words, and stay as-is.)
 */
export interface DemGridLabels {
	/** SVG <title>. Default: "3×3 DEM elevation grid". */
	title?: string;
	/** SVG <desc>. Default: the grid description. */
	description?: string;
	/** SVG aria-label. Default: "3 by 3 DEM elevation grid". */
	ariaLabel?: string;
	/** Text shown when no grid is defined. */
	emptyText?: string;
}

const DEFAULT_DEM_LABELS: Required<DemGridLabels> = {
	title: '3×3 DEM elevation grid',
	description:
		'Grid of nine elevation cells. Darker cells are higher. An arrow from the center cell shows the aspect direction, the downhill direction.',
	ariaLabel: '3 by 3 DEM elevation grid',
	emptyText: 'Enter nine elevations to draw the DEM grid.',
};

export function createDemGridGraph(
	container: HTMLElement,
	labels: DemGridLabels = {},
): DemGridGraph {
	const gridLabels: Required<DemGridLabels> = {
		...DEFAULT_DEM_LABELS,
		...labels,
	};
	const svg = el('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': gridLabels.ariaLabel,
		'aria-describedby': 'graph-desc',
	});
	const titleEl = el('title');
	titleEl.textContent = gridLabels.title;
	const descEl = el('desc');
	descEl.textContent = gridLabels.description;
	svg.append(titleEl, descEl);
	container.appendChild(svg);

	function render(state: DemGridState): void {
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);
		const g = el('g');

		const values = state.values;
		if (!values || values.length !== 9) {
			g.appendChild(
				text(VIEW_W / 2, VIEW_H / 2, gridLabels.emptyText, {
					'text-anchor': 'middle',
					fill: COLORS.label,
					'font-size': 14,
				}),
			);
			svg.appendChild(g);
			return;
		}

		const min = Math.min(...values);
		const max = Math.max(...values);
		const range = max - min;

		const cell = 84;
		const gridW = cell * 3;
		const gridH = cell * 3;
		const ox = (VIEW_W - gridW) / 2;
		const oy = (VIEW_H - gridH) / 2 - 8;

		const labels = ['NW', 'N', 'NE', 'W', 'C', 'E', 'SW', 'S', 'SE'];

		values.forEach((v, i) => {
			const row = Math.floor(i / 3);
			const col = i % 3;
			const x = ox + col * cell;
			const y = oy + row * cell;
			const t = range === 0 ? 0.5 : (v - min) / range;
			g.appendChild(
				el('rect', {
					x,
					y,
					width: cell,
					height: cell,
					fill: shade(t),
					stroke: '#ffffff',
					'stroke-width': 2,
				}),
			);
			// Dark text on light cells, white text on dark cells.
			const dark = t > 0.55;
			g.appendChild(
				text(x + 10, y + 22, labels[i], {
					'font-size': 11,
					'font-weight': '600',
					fill: dark ? '#ffffff' : COLORS.label,
				}),
			);
			g.appendChild(
				text(x + cell / 2, y + cell / 2 + 12, formatTick(v), {
					'text-anchor': 'middle',
					'font-size': 16,
					'font-weight': '600',
					fill: dark ? '#ffffff' : '#1e293b',
				}),
			);
		});

		// Center cell outline.
		g.appendChild(
			el('rect', {
				x: ox + cell,
				y: oy + cell,
				width: cell,
				height: cell,
				fill: 'none',
				stroke: COLORS.centerStroke,
				'stroke-width': 3,
			}),
		);

		// Compass labels.
		g.appendChild(
			text(ox + gridW / 2, oy - 12, 'N', {
				'text-anchor': 'middle',
				'font-weight': '700',
				fill: COLORS.compass,
			}),
		);
		g.appendChild(
			text(ox + gridW + 16, oy + gridH / 2 + 4, 'E', {
				'font-weight': '700',
				fill: COLORS.compass,
			}),
		);
		g.appendChild(
			text(ox + gridW / 2, oy + gridH + 22, 'S', {
				'text-anchor': 'middle',
				'font-weight': '700',
				fill: COLORS.compass,
			}),
		);
		g.appendChild(
			text(ox - 16, oy + gridH / 2 + 4, 'W', {
				'text-anchor': 'middle',
				'font-weight': '700',
				fill: COLORS.compass,
			}),
		);

		// Aspect arrow from the center cell.
		if (state.aspectDeg !== null) {
			const cx = ox + cell * 1.5;
			const cy = oy + cell * 1.5;
			const rad = (state.aspectDeg * Math.PI) / 180;
			const len = cell * 0.62;
			const ex = cx + Math.sin(rad) * len;
			const ey = cy - Math.cos(rad) * len;
			// Arrow shaft.
			g.appendChild(
				el('line', {
					x1: cx,
					y1: cy,
					x2: ex,
					y2: ey,
					stroke: COLORS.arrow,
					'stroke-width': 3,
					'stroke-linecap': 'round',
				}),
			);
			// Arrow head.
			const headLen = 12;
			const headAngle = Math.PI / 7;
			const a1 = rad + Math.PI - headAngle;
			const a2 = rad + Math.PI + headAngle;
			g.appendChild(
				el('line', {
					x1: ex,
					y1: ey,
					x2: ex + Math.sin(a1) * headLen,
					y2: ey - Math.cos(a1) * headLen,
					stroke: COLORS.arrow,
					'stroke-width': 3,
					'stroke-linecap': 'round',
				}),
			);
			g.appendChild(
				el('line', {
					x1: ex,
					y1: ey,
					x2: ex + Math.sin(a2) * headLen,
					y2: ey - Math.cos(a2) * headLen,
					stroke: COLORS.arrow,
					'stroke-width': 3,
					'stroke-linecap': 'round',
				}),
			);
			g.appendChild(
				el('circle', {
					cx,
					cy,
					r: 5,
					fill: COLORS.arrow,
					stroke: '#ffffff',
					'stroke-width': 2,
				}),
			);
		}

		svg.appendChild(g);
	}

	return {
		render,
		destroy() {
			svg.remove();
		},
	};
}
