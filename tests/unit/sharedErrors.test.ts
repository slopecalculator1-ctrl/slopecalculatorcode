/**
 * sharedErrors.test.ts — Phase 2.5 Task A: the shared math-error catalogue
 * is wired through the calculator libs.
 *
 * Each test passes a fake translated catalogue (a marker string per key)
 * as the last argument and asserts the localised message comes out; a
 * companion test with no catalogue asserts the English message is
 * byte-identical to before (resolveMathError falls back to the error's
 * own message). Only exported compute functions are covered here — the
 * init() DOM wiring is proven by the Playwright error-path spot checks.
 */
import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import { resolveMathError } from '../../src/i18n/errorMessages.js';
import {
	EN_STRINGS as RATE_STRINGS,
	buildRateViewModel,
	computeFunctionRate,
} from '../../src/lib/calculators/rateOfChangeCalculator.js';
import {
	EN_STRINGS as TABLE_STRINGS,
	buildTableViewModel,
	parseTableRows,
} from '../../src/lib/calculators/tableGraphCalculator.js';
import {
	EN_STRINGS as PP_STRINGS,
	refFromEquation,
} from '../../src/lib/calculators/parallelPerpendicular.js';
import {
	EN_STRINGS as DESMOS_STRINGS,
	computeDesmosEquation,
	computeParallelPerpendicular,
} from '../../src/lib/calculators/desmosSlopeCalculator.js';

describe('resolveMathError fallback', () => {
	it('empty catalogue renders the error English message byte-identically', () => {
		expect(
			resolveMathError({}, { key: 'parse.invalid', message: 'Enter a valid numerical value.' }),
		).toBe('Enter a valid numerical value.');
	});

	it('catalogue entry wins and {placeholders} are filled from params', () => {
		expect(
			resolveMathError(
				{ 'function.unknown-function': 'XX {name} YY' },
				{
					key: 'function.unknown-function',
					message: 'Unknown function "evil". Supported functions: sin, cos, tan, sqrt, abs, log, ln, exp.',
					params: { name: 'evil' },
				},
			),
		).toBe('XX evil YY');
	});
});

describe('computeFunctionRate errors', () => {
	it('unknown function resolves through the catalogue', () => {
		const result = computeFunctionRate('evil(x)', 0, 1, RATE_STRINGS, {
			'function.unknown-function': 'XX {name} YY',
		});
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.message).toBe('XX evil YY');
	});

	it('unknown function without a catalogue renders English byte-identically', () => {
		const result = computeFunctionRate('evil(x)', 0, 1);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.message).toBe(
			'Unknown function "evil". Supported functions: sin, cos, tan, sqrt, abs, log, ln, exp.',
		);
	});

	it('equal endpoints resolves through the catalogue', () => {
		const result = computeFunctionRate('x^2', 2, 2, RATE_STRINGS, {
			'function.equal-endpoints': 'ENDPOINTS XX',
		});
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.message).toBe('ENDPOINTS XX');
	});
});

describe('buildRateViewModel errors', () => {
	it('two-points bad x1 resolves through the catalogue', () => {
		const model = buildRateViewModel(
			'two-points',
			{ x1: 'abc', y1: '3', x2: '4', y2: '11' },
			{ fn: '', a: '', b: '' },
			RATE_STRINGS,
			{ 'parse.invalid': 'BAD NUM' },
		);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.message).toBe('BAD NUM');
	});

	it('function-mode bad endpoint embeds the resolved message', () => {
		const model = buildRateViewModel(
			'function',
			{ x1: '', y1: '', x2: '', y2: '' },
			{ fn: 'x^2', a: 'abc', b: '3' },
			RATE_STRINGS,
			{ 'parse.invalid': 'BAD NUM' },
		);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.message).toContain('BAD NUM');
	});

	it('two-points bad x1 without a catalogue renders English byte-identically', () => {
		const model = buildRateViewModel(
			'two-points',
			{ x1: 'abc', y1: '3', x2: '4', y2: '11' },
			{ fn: '', a: '', b: '' },
		);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.message).toBe('Enter a valid numerical value.');
	});
});

describe('parseTableRows / buildTableViewModel errors', () => {
	it('bad x cell embeds the resolved message', () => {
		const parsed = parseTableRows(
			[
				{ x: '1', y: '3' },
				{ x: 'abc', y: '7' },
			],
			TABLE_STRINGS,
			{ 'parse.invalid': 'BAD NUM' },
		);
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.message).toContain('BAD NUM');
	});

	it('bad x cell without a catalogue renders English byte-identically', () => {
		const parsed = parseTableRows([
			{ x: '1', y: '3' },
			{ x: 'abc', y: '7' },
		]);
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.message).toBe('Row 2 (X): Enter a valid numerical value.');
	});

	it('buildTableViewModel surfaces the resolved table error', () => {
		const model = buildTableViewModel(
			[
				{ x: '1', y: '3' },
				{ x: 'abc', y: '7' },
			],
			0,
			1,
			TABLE_STRINGS,
			{ 'parse.invalid': 'BAD NUM' },
		);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.message).toContain('BAD NUM');
	});
});

describe('refFromEquation errors', () => {
	it('invalid equation resolves through the catalogue', () => {
		const ref = refFromEquation('hello', PP_STRINGS, {
			'equation.invalid': 'BAD EQ',
		});
		expect(ref.ok).toBe(false);
		if (ref.ok) return;
		expect(ref.message).toBe('BAD EQ');
	});

	it('invalid equation without a catalogue renders English byte-identically', () => {
		const ref = refFromEquation('hello');
		expect(ref.ok).toBe(false);
		if (ref.ok) return;
		expect(ref.message).toBe('Enter a valid equation, for example y = 2x + 1.');
	});
});

describe('desmos compute errors', () => {
	it('computeDesmosEquation invalid equation resolves through the catalogue', () => {
		const outcome = computeDesmosEquation('hello', DESMOS_STRINGS, {
			'equation.invalid': 'BAD EQ',
		});
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toBe('BAD EQ');
	});

	it('computeParallelPerpendicular invalid equation resolves through the catalogue', () => {
		const outcome = computeParallelPerpendicular(
			'hello',
			{ x: new Fraction(2), y: new Fraction(5) },
			'parallel',
			DESMOS_STRINGS,
			{ 'equation.invalid': 'BAD EQ' },
		);
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toBe('BAD EQ');
	});

	it('computeDesmosEquation without a catalogue renders English byte-identically', () => {
		const outcome = computeDesmosEquation('hello');
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toBe('Enter a valid equation, for example y = 2x + 1.');
	});
});
