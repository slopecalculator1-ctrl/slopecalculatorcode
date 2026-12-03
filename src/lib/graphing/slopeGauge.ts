/**
 * slopeGauge.ts — USGA slope-rating gauge (SVG + TypeScript).
 * Used by the Golf Slope Calculator.
 *
 * A horizontal scale from 55 to 155 (the USGA slope-rating range) with
 * difficulty bands and a draggable marker synced to the slope-rating
 * input. The marker is keyboard-operable (arrow keys move it 1 rating
 * point, Shift = 5). The gauge only converts numbers to pixels; the
 * handicap math lives in the calculator lib.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 640;
const VIEW_H = 150;
const MIN = 55;
const MAX = 155;

const COLORS = {
	track: '#e2e8f0',
	bandEasy: '#dcfce7',
	bandAverage: '#dbeafe',
	bandHard: '#fee2e2',
	marker: '#4f46e5',
	label: '#475569',
	standard: '#dc2626',
};

export interface GaugeState {
	/** Slope rating 55–155, or null when unset/invalid. */
	value: number | null;
}

export interface GaugeCallbacks {
	onValueChange: (value: number) => void;
}

export interface SlopeGauge {
	render(state: GaugeState): void;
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
		...attrs,
	});
	t.textContent = content;
	return t;
}

/** Difficulty label for a slope rating, from the USGA table on the page. */
/**
 * Localisable labels for the slope-rating gauge. Every field is optional
 * and defaults to the English string the gauge used before i18n, so
 * existing callers that pass nothing render exactly as before.
 */
export interface SlopeGaugeLabels {
	/** SVG <title>. Default: "Slope rating scale". */
	title?: string;
	/** SVG <desc>. Default: the gauge description. */
	description?: string;
	/** SVG aria-label. Default: "Slope rating scale from 55 to 155". */
	ariaLabel?: string;
	/** Standard-rating marker text. Default: "113 — standard". */
	standardLabel?: string;
	/** Easy band label. Default: "Easier". */
	bandEasier?: string;
	/** Middle band label. Default: "Average". */
	bandAverage?: string;
	/** Hard band label. Default: "Harder". */
	bandHarder?: string;
	/** Template with {value} {label}; marker aria-label. */
	markerAria?: string;
	/** Template with {value} {label}; marker aria-valuetext. */
	markerValueText?: string;
	/** Text shown when no rating is set. */
	emptyText?: string;
	/** Difficulty word for a rating below 90. Default: "Very Easy". */
	veryEasy?: string;
	/** Difficulty word for a rating 90–100. Default: "Below Average". */
	belowAverage?: string;
	/** Difficulty word for a rating 100–119. Default: "Average". */
	average?: string;
	/** Difficulty word for a rating 120–135. Default: "Above Average". */
	aboveAverage?: string;
	/** Difficulty word for a rating above 135. Default: "Very Difficult". */
	veryDifficult?: string;
}

const DEFAULT_GAUGE_LABELS: Required<SlopeGaugeLabels> = {
	title: 'Slope rating scale',
	description:
		'Horizontal scale from slope rating 55 (very easy) to 155 (very difficult). The standard rating 113 is marked. Drag the marker or use the arrow keys to change the slope rating.',
	ariaLabel: 'Slope rating scale from 55 to 155',
	standardLabel: '113 — standard',
	bandEasier: 'Easier',
	bandAverage: 'Average',
	bandHarder: 'Harder',
	markerAria: 'Slope rating {value}, {label}. Use arrow keys to change it.',
	markerValueText: '{value}, {label}',
	emptyText: 'Enter a slope rating from 55 to 155.',
	veryEasy: 'Very Easy',
	belowAverage: 'Below Average',
	average: 'Average',
	aboveAverage: 'Above Average',
	veryDifficult: 'Very Difficult',
};

function fillGaugeLabel(template: string, vars: Record<string, string>): string {
	return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

/** Difficulty label for a slope rating, from the USGA table on the page. */
export function slopeRatingLabel(
	value: number,
	labels: SlopeGaugeLabels = {},
): string {
	const l = { ...DEFAULT_GAUGE_LABELS, ...labels };
	if (value < 90) return l.veryEasy;
	if (value <= 100) return l.belowAverage;
	if (value < 120) return l.average;
	if (value <= 135) return l.aboveAverage;
	return l.veryDifficult;
}

export function createSlopeGauge(
	container: HTMLElement,
	callbacks: GaugeCallbacks,
	labels: SlopeGaugeLabels = {},
): SlopeGauge {
	const gaugeLabels: Required<SlopeGaugeLabels> = {
		...DEFAULT_GAUGE_LABELS,
		...labels,
	};
	const svg = el('svg', {
		viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
		role: 'group',
		'aria-label': gaugeLabels.ariaLabel,
		'aria-describedby': 'graph-desc',
	});
	const titleEl = el('title');
	titleEl.textContent = gaugeLabels.title;
	const descEl = el('desc');
	descEl.textContent = gaugeLabels.description;
	svg.append(titleEl, descEl);
	container.appendChild(svg);

	let current: GaugeState | null = null;
	let dragging = false;

	const PAD_X = 40;
	const TRACK_Y = 64;
	const TRACK_W = VIEW_W - PAD_X * 2;

	function toPx(value: number): number {
		return PAD_X + ((value - MIN) / (MAX - MIN)) * TRACK_W;
	}

	function toValue(px: number): number {
		const rect = svg.getBoundingClientRect();
		const viewPx = ((px - rect.left) / rect.width) * VIEW_W;
		const v = MIN + ((viewPx - PAD_X) / TRACK_W) * (MAX - MIN);
		return Math.max(MIN, Math.min(MAX, Math.round(v)));
	}

	function render(state: GaugeState): void {
		current = state;
		while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild as Node);
		const g = el('g');

		// Difficulty bands.
		const bands: { from: number; to: number; fill: string; label: string }[] = [
			{ from: 55, to: 100, fill: COLORS.bandEasy, label: gaugeLabels.bandEasier },
			{ from: 100, to: 120, fill: COLORS.bandAverage, label: gaugeLabels.bandAverage },
			{ from: 120, to: 155, fill: COLORS.bandHard, label: gaugeLabels.bandHarder },
		];
		for (const band of bands) {
			g.appendChild(
				el('rect', {
					x: toPx(band.from),
					y: TRACK_Y - 16,
					width: toPx(band.to) - toPx(band.from),
					height: 32,
					fill: band.fill,
					rx: 6,
				}),
			);
		}

		// Track line.
		g.appendChild(
			el('line', {
				x1: PAD_X,
				y1: TRACK_Y,
				x2: PAD_X + TRACK_W,
				y2: TRACK_Y,
				stroke: COLORS.track,
				'stroke-width': 4,
				'stroke-linecap': 'round',
			}),
		);

		// Standard rating 113 marker.
		const stdX = toPx(113);
		g.appendChild(
			el('line', {
				x1: stdX,
				y1: TRACK_Y - 24,
				x2: stdX,
				y2: TRACK_Y + 24,
				stroke: COLORS.standard,
				'stroke-width': 2,
				'stroke-dasharray': '4 3',
			}),
		);
		g.appendChild(
			text(stdX, TRACK_Y - 30, gaugeLabels.standardLabel, {
				'text-anchor': 'middle',
				fill: COLORS.standard,
				'font-weight': '600',
			}),
		);

		// Band labels.
		g.appendChild(text(toPx(77), TRACK_Y + 44, gaugeLabels.bandEasier, { 'text-anchor': 'middle' }));
		g.appendChild(text(toPx(110), TRACK_Y + 44, gaugeLabels.bandAverage, { 'text-anchor': 'middle' }));
		g.appendChild(text(toPx(137), TRACK_Y + 44, gaugeLabels.bandHarder, { 'text-anchor': 'middle' }));

		// End ticks and values.
		for (const v of [55, 113, 155]) {
			const x = toPx(v);
			g.appendChild(
				el('line', {
					x1: x,
					y1: TRACK_Y - 8,
					x2: x,
					y2: TRACK_Y + 8,
					stroke: COLORS.label,
					'stroke-width': 2,
				}),
			);
		}
		g.appendChild(text(PAD_X, TRACK_Y + 62, '55', { 'text-anchor': 'middle' }));
		g.appendChild(text(PAD_X + TRACK_W, TRACK_Y + 62, '155', { 'text-anchor': 'middle' }));

		// Draggable marker.
		if (state.value !== null) {
			const mx = toPx(state.value);
			const circle = el('circle', {
				cx: mx,
				cy: TRACK_Y,
				r: 13,
				fill: '#ffffff',
				stroke: COLORS.marker,
				'stroke-width': 4,
				style: 'cursor: grab; touch-action: none;',
				tabindex: '0',
				role: 'slider',
				'aria-label': fillGaugeLabel(gaugeLabels.markerAria, {
					value: String(state.value),
					label: slopeRatingLabel(state.value, labels),
				}),
				'aria-valuemin': String(MIN),
				'aria-valuemax': String(MAX),
				'aria-valuenow': String(state.value),
				'aria-valuetext': fillGaugeLabel(gaugeLabels.markerValueText, {
					value: String(state.value),
					label: slopeRatingLabel(state.value, labels),
				}),
			} as Record<string, string | number>);
			g.appendChild(circle);
			g.appendChild(
				text(mx, TRACK_Y - 42, String(state.value), {
					'text-anchor': 'middle',
					'font-size': 15,
					'font-weight': '700',
					fill: COLORS.marker,
				}),
			);

			circle.addEventListener('pointerdown', (ev) => {
				ev.preventDefault();
				dragging = true;
				(circle as SVGCircleElement).setPointerCapture(ev.pointerId);
			});
			circle.addEventListener('keydown', (ev) => {
				const stepKey = ev.shiftKey ? 5 : 1;
				let next = state.value as number;
				if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') next -= stepKey;
				else if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') next += stepKey;
				else return;
				ev.preventDefault();
				callbacks.onValueChange(Math.max(MIN, Math.min(MAX, next)));
			});
		} else {
			g.appendChild(
				text(VIEW_W / 2, TRACK_Y - 42, gaugeLabels.emptyText, {
					'text-anchor': 'middle',
					fill: COLORS.label,
					'font-size': 13,
				}),
			);
		}

		svg.appendChild(g);
	}

	function onPointerMove(ev: PointerEvent): void {
		if (!dragging) return;
		callbacks.onValueChange(toValue(ev.clientX));
	}

	svg.addEventListener('pointermove', onPointerMove);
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
