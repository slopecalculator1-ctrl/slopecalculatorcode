import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Fraction } from '../../src/lib/math/fraction.js';
import type { Point } from '../../src/lib/math/types.js';
import {
	computeDesmosEquation,
	computeDesmosTwoPoints,
	computeParallelPerpendicular,
} from '../../src/lib/calculators/desmosSlopeCalculator.js';
import esDesmos from '../../src/i18n/pages/desmos-slope-calculator/es.json';
import frDesmos from '../../src/i18n/pages/desmos-slope-calculator/fr.json';

function pt(x: number, y: number): Point {
	return { x: new Fraction(x), y: new Fraction(y) };
}

describe('computeDesmosTwoPoints', () => {
	it('(1,2),(4,8) -> slope 2, line y = 2x', () => {
		const outcome = computeDesmosTwoPoints(pt(1, 2), pt(4, 8));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('2');
		const byLabel = (label: string) =>
			outcome.result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Line equation')).toBe('y = 2x');
		expect(byLabel('Slope')).toBe('2');
		expect(byLabel('Rise')).toBe('6');
		expect(byLabel('Run')).toBe('3');
		expect(outcome.result.graphKind).toBe('line');
		expect(outcome.result.graphSlopeLabel).toBe('2');
	});

	it('identical points -> "No unique line", not a slope', () => {
		const outcome = computeDesmosTwoPoints(pt(2, 3), pt(2, 3));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('No unique line');
		expect(outcome.result.graphKind).toBe('none');
	});

	it('vertical points -> slope undefined', () => {
		const outcome = computeDesmosTwoPoints(pt(3, 1), pt(3, 8));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('Undefined');
		expect(outcome.result.graphKind).toBe('vertical');
	});

	it('horizontal points -> slope 0', () => {
		const outcome = computeDesmosTwoPoints(pt(2, 4), pt(7, 4));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('0');
		expect(outcome.result.graphKind).toBe('horizontal');
	});
});

describe('computeDesmosEquation', () => {
	it('2x + 4y = 12 -> slope -1/2, intercept 3', () => {
		const outcome = computeDesmosEquation('2x + 4y = 12');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('-1/2 (-0.5)');
		const byLabel = (label: string) =>
			outcome.result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Slope-intercept form')).toBe('y = −0.5x + 3');
		expect(byLabel('Y-intercept')).toBe('3');
	});

	it('y = 2x + 1 -> slope 2', () => {
		const outcome = computeDesmosEquation('y = 2x + 1');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('2');
	});

	it('x = 4 -> vertical, slope undefined', () => {
		const outcome = computeDesmosEquation('x = 4');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('Undefined');
		expect(outcome.result.graphKind).toBe('vertical');
	});

	it('invalid equation -> not ok', () => {
		const outcome = computeDesmosEquation('hello');
		expect(outcome.ok).toBe(false);
	});

	it('degenerate equation 0x + 0y = 0 -> not ok', () => {
		const outcome = computeDesmosEquation('0x + 0y = 0');
		expect(outcome.ok).toBe(false);
	});
});

describe('computeDesmosEquation degenerate cases in translated locales', () => {
	// Regression test for the Phase 4 Desmos defect: the parser emits
	// kind 'degenerate-all' / 'degenerate-none' as hardcoded literals,
	// but computeDesmosEquation compared them via tpl(strings,
	// "degenerateAll"), and es/fr/it/pt/sv had translated those template
	// values — so degenerate equations fell through to the generic
	// message in those locales. The comparison is now against the
	// literals, so the specific translated message must come back.
	it('ES 0x + 0y = 0 -> specific "satisfied by every point" message', () => {
		const outcome = computeDesmosEquation('0x + 0y = 0', esDesmos.calculator as never);
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toBe(
			'Esta ecuación la satisfacen todos los puntos, por lo que no determina una línea recta única.',
		);
	});
	it('ES 0x + 0y = 5 -> specific "no solution" message', () => {
		const outcome = computeDesmosEquation('0x + 0y = 5', esDesmos.calculator as never);
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toBe(
			'Esta ecuación no tiene solución, por lo que no representa una línea recta.',
		);
	});
	it('FR 0x + 0y = 0 -> specific "satisfaite par chaque point" message', () => {
		const outcome = computeDesmosEquation('0x + 0y = 0', frDesmos.calculator as never);
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toBe(
			'Cette équation est satisfaite par chaque point, elle ne détermine donc pas une ligne droite unique.',
		);
	});
	it('degenerateAll / degenerateNone are the EN literals in all 18 locales', () => {
		const locales = ['en', 'hi', 'es', 'ru', 'fr', 'de', 'it', 'pt', 'bn', 'ja', 'ko', 'ms', 'pl', 'id', 'ar', 'bg', 'tr', 'sv'];
		for (const loc of locales) {
			const raw = fs.readFileSync(
				path.resolve(`src/i18n/pages/desmos-slope-calculator/${loc}.json`),
				'utf8',
			);
			const data = JSON.parse(raw) as {
				calculator: { templates: Record<string, string> };
			};
			expect(data.calculator.templates['degenerateAll']).toBe('degenerate-all');
			expect(data.calculator.templates['degenerateNone']).toBe('degenerate-none');
		}
	});
});

describe('computeParallelPerpendicular', () => {
	const through = pt(2, 5);

	it('parallel to y = 3x + 1 through (2,5) -> y = 3x − 1', () => {
		const outcome = computeParallelPerpendicular('y = 3x + 1', through, 'parallel');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('3');
		const byLabel = (label: string) =>
			outcome.result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Parallel line')).toBe('y = 3x − 1');
		expect(outcome.result.isPerpendicular).toBe(false);
		expect(outcome.result.dualGiven?.slope).toBe(3);
		expect(outcome.result.dualResult?.slope).toBe(3);
	});

	it('perpendicular to y = 3x + 1 through (2,5) -> slope -1/3, line y = -1/3x + 17/3', () => {
		const outcome = computeParallelPerpendicular('y = 3x + 1', through, 'perpendicular');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toContain('-1/3');
		const byLabel = (label: string) =>
			outcome.result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Perpendicular line')).toContain('17/3');
		expect(outcome.result.isPerpendicular).toBe(true);
		expect(outcome.result.dualResult?.slope).toBeCloseTo(-1 / 3, 10);
	});

	it('parallel to a vertical line is vertical', () => {
		const outcome = computeParallelPerpendicular('x = 4', through, 'parallel');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('Undefined (vertical line)');
		expect(outcome.result.dualResult?.isVertical).toBe(true);
		expect(outcome.result.dualResult?.anchor.x).toBe(2);
	});

	it('perpendicular to a vertical line is horizontal', () => {
		const outcome = computeParallelPerpendicular('x = 4', through, 'perpendicular');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('0');
		const byLabel = (label: string) =>
			outcome.result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Perpendicular line')).toBe('y = 5');
	});

	it('perpendicular to a horizontal line is vertical', () => {
		const outcome = computeParallelPerpendicular('y = 5', through, 'perpendicular');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.primary).toBe('Undefined (vertical line)');
		expect(outcome.result.dualResult?.isVertical).toBe(true);
	});

	it('invalid given equation -> not ok', () => {
		const outcome = computeParallelPerpendicular('hello', through, 'parallel');
		expect(outcome.ok).toBe(false);
	});
});
