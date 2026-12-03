/**
 * labels.ts — collision-aware SVG text-label placement for the graph modules.
 *
 * Text width is estimated at ~7px per character (12px Inter, semibold);
 * the estimate is deliberately a little wide so a chosen position keeps a
 * real gap. Labels also carry a white halo (paint-order: stroke), so a
 * 2px box gap reads as clearly separated on the page.
 */

export interface LabelBox {
	x: number;
	y: number;
	w: number;
	h: number;
}

const CHAR_W = 7;
/** A 12px label spans roughly baseline - 11 to baseline + 4. */
const LABEL_H = 15;

/**
 * Estimated bounding box of a text label drawn at (x, y) with the given
 * anchor. `x`/`y` are the same coordinates passed to the SVG text call.
 */
export function labelBox(
	x: number,
	y: number,
	text: string,
	anchor: 'start' | 'middle' | 'end' = 'start',
): LabelBox {
	const w = text.length * CHAR_W + 4;
	const left =
		anchor === 'start' ? x : anchor === 'middle' ? x - w / 2 : x - w;
	return { x: left, y: y - 11, w, h: LABEL_H };
}

export function boxesOverlap(
	a: LabelBox,
	b: LabelBox,
	margin = 2,
): boolean {
	return (
		a.x - margin < b.x + b.w &&
		b.x - margin < a.x + a.w &&
		a.y - margin < b.y + b.h &&
		b.y - margin < a.y + a.h
	);
}

export function boxInBounds(
	box: LabelBox,
	viewW: number,
	viewH: number,
	pad = 2,
): boolean {
	return (
		box.x >= pad &&
		box.y >= pad &&
		box.x + box.w <= viewW - pad &&
		box.y + box.h <= viewH - pad
	);
}

/**
 * First candidate box that stays inside the view and clears every
 * keep-out box. Returns null when no candidate fits; callers fall back
 * to the historical default position in that case.
 */
export function firstClear(
	candidates: LabelBox[],
	keepOuts: LabelBox[],
	viewW: number,
	viewH: number,
): LabelBox | null {
	for (const c of candidates) {
		if (!boxInBounds(c, viewW, viewH)) continue;
		if (keepOuts.some((k) => boxesOverlap(c, k))) continue;
		return c;
	}
	return null;
}

/**
 * A label placement: its estimated box plus the (x, y, anchor) to draw
 * it with. The box is derived from those coordinates, so choosing a
 * placement and drawing it can never drift apart.
 */
export interface LabelPlacement {
	box: LabelBox;
	x: number;
	y: number;
	anchor: 'start' | 'middle' | 'end';
}

export function labelPlacement(
	x: number,
	y: number,
	text: string,
	anchor: 'start' | 'middle' | 'end' = 'start',
): LabelPlacement {
	return { box: labelBox(x, y, text, anchor), x, y, anchor };
}

/** First candidate placement that stays in bounds and clears the keep-outs. */
export function firstClearPlacement(
	candidates: LabelPlacement[],
	keepOuts: LabelBox[],
	viewW: number,
	viewH: number,
): LabelPlacement | null {
	for (const c of candidates) {
		if (!boxInBounds(c.box, viewW, viewH)) continue;
		if (keepOuts.some((k) => boxesOverlap(c.box, k))) continue;
		return c;
	}
	return null;
}
