import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	compassPoint,
	computeHorn,
	computeProfile,
	computeTwoPointElevation,
	formatBearing,
	usdaSlopeClass,
	type DemGrid,
} from '../../src/lib/calculators/qgisSlopeCalculator.js';

function f(n: number): Fraction {
	return new Fraction(n);
}

describe('computeTwoPointElevation', () => {
	it('A(0,0,50) B(120,160,102) -> grade 26%, angle 14.57°, 3D 206.65 m, bearing N 36.9° E', () => {
		const outcome = computeTwoPointElevation(
			{ easting: f(0), northing: f(0), elevation: f(50) },
			{ easting: f(120), northing: f(160), elevation: f(102) },
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		const { result } = outcome;
		expect(result.percent).toBeCloseTo(26, 10);
		expect(result.angleDeg).toBeCloseTo(14.5742, 4);
		const byLabel = (label: string) =>
			result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Horizontal distance')).toBe('200 m');
		expect(byLabel('Elevation change')).toBe('+52 m');
		expect(byLabel('3D distance')).toBe('206.65 m');
		expect(byLabel('Direction (bearing)')).toContain('N 36.9° E');
		expect(byLabel('Direction (bearing)')).toContain('NE');
		expect(byLabel('Terrain class (USDA)')).toContain('D — Moderately steep');
		expect(result.triangle).toEqual({ run: 200, rise: 52 });
	});

	it('downhill gives a negative grade', () => {
		const outcome = computeTwoPointElevation(
			{ easting: f(0), northing: f(0), elevation: f(100) },
			{ easting: f(100), northing: f(0), elevation: f(90) },
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent).toBeCloseTo(-10, 10);
	});

	it('level ground gives 0%', () => {
		const outcome = computeTwoPointElevation(
			{ easting: f(0), northing: f(0), elevation: f(50) },
			{ easting: f(100), northing: f(0), elevation: f(50) },
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent).toBe(0);
		expect(outcome.result.angleDeg).toBe(0);
	});

	it('same easting and northing -> not ok', () => {
		const outcome = computeTwoPointElevation(
			{ easting: f(10), northing: f(20), elevation: f(50) },
			{ easting: f(10), northing: f(20), elevation: f(60) },
		);
		expect(outcome.ok).toBe(false);
	});
});

describe('computeHorn — 3×3 DEM grid', () => {
	function grid(values: number[], cellSize = 10): DemGrid {
		return {
			values: values.map((v) => f(v)) as DemGrid['values'],
			cellSize: f(cellSize),
		};
	}

	it('worked grid -> dz/dx 0.25, dz/dy -0.1, grade 26.93%, angle 15.07°, aspect 248.2° WSW', () => {
		const outcome = computeHorn(
			grid([100, 102, 105, 101, 103, 106, 102, 104, 107]),
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		const { result } = outcome;
		expect(result.percent).toBeCloseTo(26.9258, 4);
		expect(result.angleDeg).toBeCloseTo(15.07, 2);
		expect(result.aspectDeg).toBeCloseTo(248.2, 1);
		const byLabel = (label: string) =>
			result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('dz/dx (west to east)')).toBe('0.25');
		expect(byLabel('dz/dy (south to north)')).toBe('-0.1');
		expect(byLabel('Aspect')).toContain('WSW');
		expect(result.demValues).toEqual([100, 102, 105, 101, 103, 106, 102, 104, 107]);
	});

	it('flat grid -> 0% and undefined aspect', () => {
		const outcome = computeHorn(grid([50, 50, 50, 50, 50, 50, 50, 50, 50]));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent).toBe(0);
		expect(outcome.result.aspectDeg).toBeNull();
	});

	it('east-rising plane -> aspect faces west (270°)', () => {
		// Elevations increase by 10 per cell to the east, constant north-south.
		const outcome = computeHorn(grid([0, 0, 10, 0, 0, 10, 0, 0, 10], 10));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		// dz/dx = 1, dz/dy = 0, so the downhill direction is due west.
		expect(outcome.result.aspectDeg).toBeCloseTo(270, 6);
	});

	it('cell size zero -> not ok', () => {
		const outcome = computeHorn(grid([100, 102, 105, 101, 103, 106, 102, 104, 107], 0));
		expect(outcome.ok).toBe(false);
	});
});

describe('computeProfile', () => {
	it('120 -> 490 over 2000 m -> grade 18.5%, angle 10.48°, 3D 2033.94 m', () => {
		const outcome = computeProfile(f(120), f(490), f(2000));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent).toBeCloseTo(18.5, 10);
		expect(outcome.result.angleDeg).toBeCloseTo(10.4812, 4);
		const byLabel = (label: string) =>
			outcome.result.details.find((d) => d.label === label)?.value ?? '';
		expect(byLabel('Elevation change')).toBe('+370 m');
		expect(byLabel('3D distance')).toBe('2033.94 m');
		expect(byLabel('Terrain class (USDA)')).toContain('D — Moderately steep');
		expect(outcome.result.triangle).toEqual({ run: 2000, rise: 370 });
	});

	it('zero distance -> not ok', () => {
		const outcome = computeProfile(f(120), f(490), f(0));
		expect(outcome.ok).toBe(false);
	});
});

describe('compass helpers', () => {
	it('compassPoint gives the nearest 16-point name', () => {
		expect(compassPoint(0)).toBe('N');
		expect(compassPoint(90)).toBe('E');
		expect(compassPoint(180)).toBe('S');
		expect(compassPoint(270)).toBe('W');
		expect(compassPoint(248.2)).toBe('WSW');
		expect(compassPoint(36.87)).toBe('NE');
	});

	it('formatBearing writes N 36.9° E style bearings', () => {
		expect(formatBearing(0)).toBe('N');
		expect(formatBearing(90)).toBe('E');
		expect(formatBearing(36.87)).toBe('N 36.9° E');
		expect(formatBearing(200)).toBe('S 20° W');
		expect(formatBearing(315)).toBe('N 45° W');
	});

	it('usdaSlopeClass follows the USDA bands', () => {
		expect(usdaSlopeClass(2)).toContain('A —');
		expect(usdaSlopeClass(5)).toContain('B —');
		expect(usdaSlopeClass(10)).toContain('C —');
		expect(usdaSlopeClass(20)).toContain('D —');
		expect(usdaSlopeClass(45)).toContain('E —');
		expect(usdaSlopeClass(70)).toContain('F —');
	});
});
