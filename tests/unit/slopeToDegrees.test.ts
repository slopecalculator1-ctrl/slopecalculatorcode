import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	computeDegreesFromSlope,
	computeSlopeFromAngle,
	formatAngleDeg,
} from '../../src/lib/calculators/slopeToDegrees.js';

describe('computeDegreesFromSlope', () => {
	it('slope 1 -> 45° (signed and inclination)', () => {
		const outcome = computeDegreesFromSlope(new Fraction(1), 'slope-to-degrees');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.signedDeg).toBeCloseTo(45, 10);
		expect(outcome.result.inclinationDeg).toBeCloseTo(45, 10);
		expect(formatAngleDeg(outcome.result.signedDeg as number)).toBe('45°');
	});

	it('slope 0.5 -> ≈ 26.565°', () => {
		const outcome = computeDegreesFromSlope(new Fraction(1, 2), 'slope-to-degrees');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.signedDeg).toBeCloseTo(26.565, 3);
		expect(formatAngleDeg(outcome.result.signedDeg as number)).toBe('≈ 26.57°');
	});

	it('slope 0.57735 (tan 30°) -> exactly 30°', () => {
		const outcome = computeDegreesFromSlope(
			Fraction.fromDecimalString('0.57735'),
			'slope-to-degrees',
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.signedDeg).toBe(30);
		expect(outcome.result.inclinationDeg).toBe(30);
		expect(formatAngleDeg(outcome.result.signedDeg as number)).toBe('30°');
	});

	it('slope 0.5774 -> still ≈ 30°, not exact', () => {
		const outcome = computeDegreesFromSlope(
			Fraction.fromDecimalString('0.5774'),
			'slope-to-degrees',
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.signedDeg).not.toBe(30);
		expect(formatAngleDeg(outcome.result.signedDeg as number)).toBe(
			'≈ 30°',
		);
	});

	it('slope -1 -> signed -45°, inclination 135° (conventions kept distinct)', () => {
		const outcome = computeDegreesFromSlope(new Fraction(-1), 'slope-to-degrees');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.signedDeg).toBeCloseTo(-45, 10);
		expect(outcome.result.inclinationDeg).toBeCloseTo(135, 10);
	});

	it('slope 0 -> 0° (horizontal line)', () => {
		const outcome = computeDegreesFromSlope(new Fraction(0), 'slope-to-degrees');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.signedDeg).toBe(0);
		expect(outcome.result.inclinationDeg).toBe(0);
	});

	it('100% -> slope 1 -> 45°', () => {
		const outcome = computeDegreesFromSlope(
			new Fraction(1),
			'percent-to-degrees',
			new Fraction(100),
		);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.signedDeg).toBeCloseTo(45, 10);
		expect(outcome.result.percent?.equals(new Fraction(100))).toBe(true);
	});
});

describe('computeSlopeFromAngle', () => {
	it('angle 30° -> slope ≈ 0.57735', () => {
		const outcome = computeSlopeFromAngle(30);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope?.toNumber()).toBeCloseTo(0.57735, 5);
		// The round-trip angle snaps to exactly 30°: the slope
		// 0.57735 is tan(30°) at the 5 decimals the site displays.
		expect(outcome.result.signedDeg).toBe(30);
		expect(outcome.result.inclinationDeg).toBe(30);
	});

	it('angle 45° -> slope 1', () => {
		const outcome = computeSlopeFromAngle(45);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope?.equals(new Fraction(1))).toBe(true);
	});

	it('angle 135° -> slope -1 (inclination input works via tan period)', () => {
		const outcome = computeSlopeFromAngle(135);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope?.toNumber()).toBeCloseTo(-1, 5);
		expect(outcome.result.signedDeg).toBeCloseTo(-45, 5);
		expect(outcome.result.inclinationDeg).toBeCloseTo(135, 5);
	});

	it('angle 90° -> error, never a misleading large finite slope', () => {
		const outcome = computeSlopeFromAngle(90);
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('undefined');
	});

	it('angle 270° -> error (90° + k·180°)', () => {
		const outcome = computeSlopeFromAngle(270);
		expect(outcome.ok).toBe(false);
	});

	it('angle 0° -> slope 0', () => {
		const outcome = computeSlopeFromAngle(0);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope?.equals(new Fraction(0))).toBe(true);
	});
});
