/**
 * triangleGraph.ts — interactive right-triangle viz for the Rise Over Run
 * calculator. Reuses the shared triangle renderer from percentGraph.ts
 * with rise-over-run labels (the slope ratio instead of a percent).
 */
import {
	createTriangleGraph,
	type TriangleCallbacks,
	type TriangleEndpoint,
	type TriangleGraph,
	type TriangleLabels,
} from './percentGraph.js';

export type { TriangleEndpoint, TriangleLabels } from './percentGraph.js';

export function createRiseOverRunGraph(
	container: HTMLElement,
	callbacks: TriangleCallbacks,
	labels: TriangleLabels = {},
): TriangleGraph {
	return createTriangleGraph(container, callbacks, {
		title: 'Rise over run triangle',
		description:
			'Interactive right triangle. Drag the endpoint to change the rise and run; the slope ratio updates with it.',
		labels,
	});
}
