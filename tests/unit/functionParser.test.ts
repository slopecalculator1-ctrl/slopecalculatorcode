import { describe, expect, it } from 'vitest';
import {
	averageRateOfChangeFromFunction,
	evaluate,
	isDefinedAt,
	parseFunction,
	sampleExpression,
	sampleFunction,
} from '../../src/lib/math/functionParser.js';

describe('parseFunction / evaluate', () => {
	it('x^2 evaluates at 3 -> 9', () => {
		expect(evaluate('x^2', 3)).toBe(9);
		expect(evaluate('x^2', -2)).toBe(4);
	});

	it('2*x+3 evaluates at 4 -> 11', () => {
		expect(evaluate('2*x+3', 4)).toBe(11);
	});

	it('x^2+2*x+1 evaluates at 2 -> 9', () => {
		expect(evaluate('x^2+2*x+1', 2)).toBe(9);
	});

	it('sqrt(x) evaluates at 16 -> 4', () => {
		expect(evaluate('sqrt(x)', 16)).toBe(4);
	});

	it('1/x evaluates at 4 -> 0.25', () => {
		expect(evaluate('1/x', 4)).toBe(0.25);
	});

	it('unary minus: -x^2 at 3 -> -9', () => {
		expect(evaluate('-x^2', 3)).toBe(-9);
	});

	it('implicit multiplication: 2x at 3 -> 6', () => {
		expect(evaluate('2x', 3)).toBe(6);
	});

	it('parentheses and precedence: (x+1)*(x-1) at 3 -> 8', () => {
		expect(evaluate('(x+1)*(x-1)', 3)).toBe(8);
	});

	it('functions: sin(0) -> 0, cos(0) -> 1, exp(0) -> 1, abs(-3) -> 3', () => {
		expect(evaluate('sin(x)', 0)).toBe(0);
		expect(evaluate('cos(x)', 0)).toBe(1);
		expect(evaluate('exp(x)', 0)).toBe(1);
		expect(evaluate('abs(x)', -3)).toBe(3);
	});

	it('log is base-10 and ln is natural: log(100) -> 2, ln(e) -> 1', () => {
		expect(evaluate('log(x)', 100)).toBeCloseTo(2, 10);
		expect(evaluate('ln(x)', Math.E)).toBeCloseTo(1, 10);
	});

	it('optional f(x) = prefix is accepted', () => {
		expect(evaluate('f(x) = x^2', 3)).toBe(9);
	});

	it('right-associative power: 2^3^2 -> 512', () => {
		expect(evaluate('2^3^2', 0)).toBe(512);
	});

	it('parsed function can be reused', () => {
		const parsed = parseFunction('x^2');
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(parsed.fn.evaluate(1)).toBe(1);
			expect(parsed.fn.evaluate(2)).toBe(4);
			expect(parsed.fn.evaluate(3)).toBe(9);
			expect(parsed.fn.source).toBe('x^2');
		}
	});
});

describe('evaluate returns null (never throws, never NaN/Infinity)', () => {
	it('1/x at 0 -> null (division by zero)', () => {
		expect(evaluate('1/x', 0)).toBeNull();
	});

	it('sqrt(x) at -1 -> null', () => {
		expect(evaluate('sqrt(x)', -1)).toBeNull();
	});

	it('log(x) / ln(x) at 0 and below -> null', () => {
		expect(evaluate('log(x)', 0)).toBeNull();
		expect(evaluate('log(x)', -5)).toBeNull();
		expect(evaluate('ln(x)', 0)).toBeNull();
	});

	it('0^0 and 0 to a negative power -> null', () => {
		expect(evaluate('x^0', 0)).toBeNull();
		expect(evaluate('x^(-1)', 0)).toBeNull();
	});

	it('negative base to a fractional power -> null', () => {
		expect(evaluate('(-8)^(1/3)', 0)).toBeNull();
	});

	it('overflow -> null, not Infinity', () => {
		expect(evaluate('exp(x)', 1000)).toBeNull();
	});

	it('unparseable input -> null, not a throw', () => {
		expect(evaluate('2x +', 1)).toBeNull();
		expect(evaluate('', 1)).toBeNull();
		expect(() => evaluate('2x +', 1)).not.toThrow();
	});
});

describe('parseFunction rejection', () => {
	it('empty input -> empty error', () => {
		const r = parseFunction('');
		expect(r.ok).toBe(false);
		if (!r.ok) expect(r.error.code).toBe('empty');
		const spaces = parseFunction('   ');
		expect(spaces.ok).toBe(false);
		if (!spaces.ok) expect(spaces.error.code).toBe('empty');
	});

	it('eval( is rejected (not whitelisted)', () => {
		const r = parseFunction('eval(x)');
		expect(r.ok).toBe(false);
		if (!r.ok) expect(r.error.code).toBe('unknown-function');
	});

	it('Function( is rejected (not whitelisted)', () => {
		const r = parseFunction('Function(x)');
		expect(r.ok).toBe(false);
		if (!r.ok) expect(r.error.code).toBe('unknown-function');
	});

	it('unknown function foo( is rejected', () => {
		const r = parseFunction('foo(x)');
		expect(r.ok).toBe(false);
		if (!r.ok) {
			expect(r.error.code).toBe('unknown-function');
			expect(r.error.message).toContain('foo');
		}
	});

	it('unknown identifier y is rejected', () => {
		const r = parseFunction('y + 1');
		expect(r.ok).toBe(false);
		if (!r.ok) expect(r.error.code).toBe('unknown-identifier');
	});

	it('unknown identifier in "2*z" is rejected', () => {
		const r = parseFunction('2*z');
		expect(r.ok).toBe(false);
		if (!r.ok) expect(r.error.code).toBe('unknown-identifier');
	});

	it('malformed input is rejected without throwing', () => {
		expect(() => parseFunction('2x +')).not.toThrow();
		const r = parseFunction('2x +');
		expect(r.ok).toBe(false);
		if (!r.ok) expect(r.error.code).toBe('invalid');
		const unbalanced = parseFunction('(x+1');
		expect(unbalanced.ok).toBe(false);
	});

	it('never throws raw internals', () => {
		expect(() => parseFunction('x^^2')).not.toThrow();
		expect(() => parseFunction('sin()')).not.toThrow();
		expect(() => parseFunction(')x(')).not.toThrow();
	});
});

describe('isDefinedAt', () => {
	it('1/x is defined at 2, undefined at 0', () => {
		expect(isDefinedAt('1/x', 2)).toBe(true);
		expect(isDefinedAt('1/x', 0)).toBe(false);
	});

	it('sqrt(x) is defined at 4, undefined at -1', () => {
		expect(isDefinedAt('sqrt(x)', 4)).toBe(true);
		expect(isDefinedAt('sqrt(x)', -1)).toBe(false);
	});

	it('unparseable input is not defined anywhere', () => {
		expect(isDefinedAt('foo(x)', 1)).toBe(false);
	});
});

describe('averageRateOfChangeFromFunction (§29)', () => {
	it('f(x) = x² over [1, 3] -> 4', () => {
		const r = averageRateOfChangeFromFunction('x^2', 1, 3);
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value).toBe(4);
	});

	it('f(x) = 2x + 3 over [0, 4] -> 2 (linear = constant rate)', () => {
		const r = averageRateOfChangeFromFunction('2*x+3', 0, 4);
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value).toBe(2);
	});

	it('equal endpoints -> invalid', () => {
		const r = averageRateOfChangeFromFunction('x^2', 2, 2);
		expect(r.ok).toBe(false);
		if (!r.ok) {
			expect(r.error.code).toBe('invalid');
			expect(r.error.message).toBe('The interval endpoints must be different.');
		}
	});

	it('f undefined at an endpoint -> invalid', () => {
		const r = averageRateOfChangeFromFunction('1/(x-1)', 0, 1);
		expect(r.ok).toBe(false);
		if (!r.ok) {
			expect(r.error.message).toBe(
				'The function is undefined at one or both interval endpoints.',
			);
		}
	});

	it('unparseable function -> error, not a throw', () => {
		const r = averageRateOfChangeFromFunction('eval(x)', 0, 1);
		expect(r.ok).toBe(false);
	});
});

describe('sampleFunction (domain-safe sampling)', () => {
	it('samples x^2 over [0, 2] with 3 points', () => {
		const samples = sampleExpression('x^2', 0, 2, 3);
		expect(samples).toEqual([
			{ x: 0, y: 0 },
			{ x: 1, y: 1 },
			{ x: 2, y: 4 },
		]);
	});

	it('marks domain gaps with y: null instead of joining across them', () => {
		const parsed = parseFunction('1/x');
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			const samples = sampleFunction(parsed.fn, -1, 1, 3);
			expect(samples).toEqual([
				{ x: -1, y: -1 },
				{ x: 0, y: null },
				{ x: 1, y: 1 },
			]);
		}
	});

	it('unparseable expression -> null', () => {
		expect(sampleExpression('foo(x)', 0, 1, 3)).toBeNull();
	});
});
