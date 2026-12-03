/**
 * rate.ts — average rate of change of f over [a, b].
 *
 * The function is parsed and evaluated with a small restricted
 * expression parser — never eval() and never the Function constructor.
 * Supported: numbers and decimals, the variable x, + - * / ^,
 * parentheses, unary minus, Unicode superscripts ² ³, and implicit
 * multiplication ("2x", "2(x+1)"). "^" takes integer exponents only,
 * so every value stays an exact Fraction. An optional leading
 * "f(x) =" prefix is accepted and ignored.
 */
import { Fraction } from './fraction.js';
import type { ParseError } from './types.js';

export type RateResult =
	| { ok: true; value: Fraction }
	| { ok: false; error: ParseError };

const INVALID_MESSAGE = 'Enter a valid function, for example f(x) = x².';
const UNDEFINED_MESSAGE =
	'The function is undefined at one or both interval endpoints.';
const EQUAL_ENDPOINTS_MESSAGE = 'The interval endpoints must be different.';

/** Cap on |exponent| so a hostile "x^999999" cannot blow up BigInts. */
const MAX_EXPONENT = 1000;

function invalid(): ParseError {
	return { code: 'invalid', key: 'rate.invalid-function', message: INVALID_MESSAGE };
}

function undefinedAtEndpoint(): ParseError {
	return { code: 'invalid', key: 'rate.undefined-at-endpoint', message: UNDEFINED_MESSAGE };
}

/** Raised for a malformed expression; mapped to the invalid error. */
class InvalidExpressionError extends Error {}

/** Raised when evaluation hits division by zero (or 0^0 / 0^negative). */
class UndefinedAtEndpointError extends Error {}

// ---------- Tokenizer ----------

type Token =
	| { type: 'number'; text: string }
	| { type: 'variable' }
	| { type: 'operator'; value: '+' | '-' | '*' | '/' | '^' }
	| { type: 'lparen' }
	| { type: 'rparen' };

function normalizeSuperscripts(input: string): string {
	return input
		.replace(/²/g, '^2')
		.replace(/³/g, '^3')
		.replace(/⁰/g, '^0')
		.replace(/¹/g, '^1')
		.replace(/⁴/g, '^4')
		.replace(/⁵/g, '^5')
		.replace(/⁶/g, '^6')
		.replace(/⁷/g, '^7')
		.replace(/⁸/g, '^8')
		.replace(/⁹/g, '^9');
}

function tokenize(input: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;
	while (i < input.length) {
		const ch = input[i];
		if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
			i++;
			continue;
		}
		if (ch >= '0' && ch <= '9' || ch === '.') {
			const match = /^(?:\d+\.?\d*|\.\d+)/.exec(input.slice(i));
			if (!match) throw new InvalidExpressionError('Bad number.');
			tokens.push({ type: 'number', text: match[0] });
			i += match[0].length;
			continue;
		}
		if (ch === 'x' || ch === 'X') {
			tokens.push({ type: 'variable' });
			i++;
			continue;
		}
		if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
			tokens.push({ type: 'operator', value: ch });
			i++;
			continue;
		}
		if (ch === '(') {
			tokens.push({ type: 'lparen' });
			i++;
			continue;
		}
		if (ch === ')') {
			tokens.push({ type: 'rparen' });
			i++;
			continue;
		}
		throw new InvalidExpressionError(`Unexpected character: ${ch}`);
	}
	return tokens;
}

// ---------- AST ----------

type Expr =
	| { type: 'number'; value: Fraction }
	| { type: 'variable' }
	| { type: 'neg'; inner: Expr }
	| { type: 'binary'; op: '+' | '-' | '*' | '/'; left: Expr; right: Expr }
	| { type: 'power'; base: Expr; exponent: number };

function startsPrimary(token: Token | undefined): boolean {
	return (
		token !== undefined &&
		(token.type === 'number' ||
			token.type === 'variable' ||
			token.type === 'lparen')
	);
}

class Parser {
	private readonly tokens: Token[];
	private pos = 0;

	constructor(tokens: Token[]) {
		this.tokens = tokens;
	}

	private peek(): Token | undefined {
		return this.tokens[this.pos];
	}

	private next(): Token | undefined {
		return this.tokens[this.pos++];
	}

	private expectOperator(value: string): boolean {
		const t = this.peek();
		if (t && t.type === 'operator' && t.value === value) {
			this.pos++;
			return true;
		}
		return false;
	}

	parse(): Expr {
		if (this.tokens.length === 0) {
			throw new InvalidExpressionError('Empty expression.');
		}
		const expr = this.parseExpr();
		if (this.pos !== this.tokens.length) {
			throw new InvalidExpressionError('Trailing characters.');
		}
		return expr;
	}

	private parseExpr(): Expr {
		let left = this.parseTerm();
		for (;;) {
			if (this.expectOperator('+')) {
				left = { type: 'binary', op: '+', left, right: this.parseTerm() };
			} else if (this.expectOperator('-')) {
				left = { type: 'binary', op: '-', left, right: this.parseTerm() };
			} else {
				return left;
			}
		}
	}

	private parseTerm(): Expr {
		let left = this.parseFactor();
		for (;;) {
			if (this.expectOperator('*')) {
				left = { type: 'binary', op: '*', left, right: this.parseFactor() };
			} else if (this.expectOperator('/')) {
				left = { type: 'binary', op: '/', left, right: this.parseFactor() };
			} else if (startsPrimary(this.peek())) {
				// Implicit multiplication: "2x", "2(x+1)", "(x+1)(x+2)".
				left = { type: 'binary', op: '*', left, right: this.parseFactor() };
			} else {
				return left;
			}
		}
	}

	private parseFactor(): Expr {
		if (this.expectOperator('-')) {
			return { type: 'neg', inner: this.parseFactor() };
		}
		if (this.expectOperator('+')) {
			return this.parseFactor();
		}
		return this.parsePower();
	}

	private parsePower(): Expr {
		const base = this.parsePrimary();
		if (!this.expectOperator('^')) return base;
		let negative = false;
		if (this.expectOperator('-')) negative = true;
		else if (this.expectOperator('+')) negative = false;
		const token = this.next();
		if (!token || token.type !== 'number' || token.text.includes('.')) {
			throw new InvalidExpressionError('Exponent must be an integer.');
		}
		const exponent = Number.parseInt(token.text, 10) * (negative ? -1 : 1);
		if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > MAX_EXPONENT) {
			throw new InvalidExpressionError('Exponent out of range.');
		}
		return { type: 'power', base, exponent };
	}

	private parsePrimary(): Expr {
		const token = this.next();
		if (!token) throw new InvalidExpressionError('Unexpected end.');
		if (token.type === 'number') {
			return { type: 'number', value: Fraction.fromDecimalString(token.text) };
		}
		if (token.type === 'variable') {
			return { type: 'variable' };
		}
		if (token.type === 'lparen') {
			const inner = this.parseExpr();
			const closing = this.next();
			if (!closing || closing.type !== 'rparen') {
				throw new InvalidExpressionError('Missing closing parenthesis.');
			}
			return inner;
		}
		throw new InvalidExpressionError('Unexpected token.');
	}
}

// ---------- Evaluation (exact Fractions) ----------

function powFraction(base: Fraction, exponent: number): Fraction {
	if (base.isZero()) {
		if (exponent <= 0) throw new UndefinedAtEndpointError();
		return new Fraction(0);
	}
	if (exponent === 0) return new Fraction(1);
	if (exponent < 0) {
		return new Fraction(1).div(powFraction(base, -exponent));
	}
	// Exponentiation by squaring.
	let result = new Fraction(1);
	let factor = base;
	let exp = exponent;
	while (exp > 0) {
		if (exp % 2 === 1) result = result.mul(factor);
		exp = Math.floor(exp / 2);
		if (exp > 0) factor = factor.mul(factor);
	}
	return result;
}

function evaluate(expr: Expr, x: Fraction): Fraction {
	switch (expr.type) {
		case 'number':
			return expr.value;
		case 'variable':
			return x;
		case 'neg':
			return evaluate(expr.inner, x).neg();
		case 'binary': {
			const left = evaluate(expr.left, x);
			const right = evaluate(expr.right, x);
			switch (expr.op) {
				case '+':
					return left.add(right);
				case '-':
					return left.sub(right);
				case '*':
					return left.mul(right);
				case '/':
					if (right.isZero()) throw new UndefinedAtEndpointError();
					return left.div(right);
			}
			break;
		}
		case 'power':
			return powFraction(evaluate(expr.base, x), expr.exponent);
	}
}

// ---------- Public API ----------

export function averageRateOfChange(
	fnExpr: string,
	a: Fraction,
	b: Fraction,
): RateResult {
	if (a.equals(b)) {
		return {
			ok: false,
			error: { code: 'invalid', key: 'rate.equal-endpoints', message: EQUAL_ENDPOINTS_MESSAGE },
		};
	}
	// Accept an optional leading "f(x) =" prefix; the rest is the expression.
	const stripped = fnExpr.replace(/^\s*f\s*\(\s*x\s*\)\s*=\s*/i, '');
	const normalized = normalizeSuperscripts(stripped);
	let ast: Expr;
	try {
		ast = new Parser(tokenize(normalized)).parse();
	} catch (error) {
		if (error instanceof InvalidExpressionError) {
			return { ok: false, error: invalid() };
		}
		return { ok: false, error: invalid() };
	}
	try {
		const fa = evaluate(ast, a);
		const fb = evaluate(ast, b);
		const value = fb.sub(fa).div(b.sub(a));
		return { ok: true, value };
	} catch (error) {
		if (error instanceof UndefinedAtEndpointError) {
			return { ok: false, error: undefinedAtEndpoint() };
		}
		if (error instanceof RangeError) {
			// Division by zero from Fraction arithmetic.
			return { ok: false, error: undefinedAtEndpoint() };
		}
		return { ok: false, error: invalid() };
	}
}
