import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	adaFromRise,
	adaFromRun,
	adaCheck,
	adaDesign,
} from '../../src/lib/calculators/conversions.js';
import ruAda from '../../src/i18n/pages/ada-ramp-calculator/ru.json';
import deAda from '../../src/i18n/pages/ada-ramp-calculator/de.json';

describe('adaDesign', () => {
	it('30 in rise -> 360 in run, 1 run, 0 intermediate landings', () => {
		const out = adaDesign(new Fraction(30));
		expect(out.minRunIn.equals(new Fraction(360))).toBe(true);
		expect(out.runs).toBe(1);
		expect(out.intermediateLandings).toBe(0);
		expect(out.surfaceLengthIn).toBeCloseTo(361.2478, 3);
		expect(out.totalFootprintIn).toBe(480);
	});
	it('36 in rise -> 432 in run, 2 runs, 1 intermediate landing, 51 ft footprint', () => {
		const out = adaDesign(new Fraction(36));
		expect(out.minRunIn.equals(new Fraction(432))).toBe(true);
		expect(out.runs).toBe(2);
		expect(out.intermediateLandings).toBe(1);
		expect(out.totalFootprintIn).toBe(612);
	});
	it('31 in rise needs 2 runs (30 in max per run)', () => {
		const out = adaDesign(new Fraction(31));
		expect(out.runs).toBe(2);
	});
});

describe('adaFromRise / adaFromRun', () => {
	it('30 in rise -> minimum run 30 ft', () => {
		const out = adaFromRise(new Fraction(30));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('30 ft');
		expect(out.details.find((d) => d.label === 'Maximum slope')?.value).toBe('1:12 (8.33%)');
		expect(out.details.find((d) => d.label === 'Minimum clear width')?.value).toBe('36 in');
		expect(out.details.find((d) => d.label === 'Maximum cross slope')?.value).toBe('1:48 (2.08%)');
	});
	it('20 ft available -> maximum rise 20 in', () => {
		const out = adaFromRun(new Fraction(20));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('20 in');
	});
	it('zero rise -> error', () => {
		const out = adaFromRise(new Fraction(0));
		expect('error' in out).toBe(true);
	});
});

describe('adaCheck', () => {	it('9 in over 100 in -> 9%, not compliant, 8 in short', () => {
		const out = adaCheck(new Fraction(9), new Fraction(100));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('Not compliant');
		expect(out.details.find((d) => d.label === 'Minimum run required')?.value).toBe('108 in (9 ft)');
	});
	it('6 in over 72 in -> 8.33%, compliant', () => {
		const out = adaCheck(new Fraction(6), new Fraction(72));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('Compliant');
	});
});

describe('adaFromRise split-runs step result (plural-suffix fix)', () => {
	// Regression test for the "2 маршs" defect: the old
	// "runIntermediateLanding" template ("{p0} run{p1}, ...") was filled
	// with the English plural suffix "" / "s" in every locale, so ru/bg/pl
	// (and de/ar/tr/sv/id/ms, where plurals are not an "s" suffix at all)
	// rendered a stray "s". The step result now uses the label-form
	// "runsIntermediateLandings" template, whose nouns are already
	// inflected per locale, so no plural suffix is ever injected.
	const splitStepResult = (out: ReturnType<typeof adaFromRise>) => {
		expect('error' in out).toBe(false);
		if ('error' in out) throw new Error('unexpected error');
		const step = out.steps.find((s) => s.result !== undefined && /Runs:|Марши:|Läufe:/.test(s.result));
		expect(step).toBeDefined();
		return step!.result!;
	};

	it('EN 36 in rise -> "Runs: 2, intermediate landings: 1"', () => {
		expect(splitStepResult(adaFromRise(new Fraction(36)))).toBe(
			'Runs: 2, intermediate landings: 1',
		);
	});
	it('EN 30 in rise -> "Runs: 1, intermediate landings: 0" (singular run, label form)', () => {
		expect(splitStepResult(adaFromRise(new Fraction(30)))).toBe(
			'Runs: 1, intermediate landings: 0',
		);
	});
	it('RU 36 in rise -> "Марши: 2, промежуточные площадки: 1" (no stray "s")', () => {
		const result = splitStepResult(
			adaFromRise(new Fraction(36), ruAda.calculator as never),
		);
		expect(result).toBe('Марши: 2, промежуточные площадки: 1');
		expect(result).not.toMatch(/маршs|площадкаs/);
	});
	it('DE 36 in rise -> "Läufe: 2, Zwischenpodeste: 1" (umlaut plural, no "s")', () => {
		const result = splitStepResult(
			adaFromRise(new Fraction(36), deAda.calculator as never),
		);
		expect(result).toBe('Läufe: 2, Zwischenpodeste: 1');
		expect(result).not.toMatch(/Laufs|Zwischenpodests/);
	});
});
