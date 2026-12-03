/**
 * functionParser.ts — a SAFE expression parser + evaluator for
 * rate-of-change pages (P10) and any other function-based calculator.
 *
 * Supported: numbers and decimals, the variable x, + - * / ^,
 * parentheses, unary minus, implicit multiplication ("2x", "2(x+1)"),
 * the constants pi and e, and the functions
 * sin / cos / tan / sqrt / abs / log / ln / exp.
 *
 * - `log` is base-10; `ln` is the natural logarithm; `exp` is e^x.
 * - `^` is right-associative and accepts any finite real exponent;
 *   evaluation is floating-point because the supported functions are
 *   transcendental (contrast rate.ts, which stays in exact Fractions
 *   but supports no transcendental functions).
 * - Evaluation NEVER throws and NEVER uses eval() or the Function
 *   constructor: the input is tokenized and parsed into an AST, and
 *   only whitelisted tokens reach the evaluator.
 * - evaluate() returns null (not NaN/Infinity, never a thrown error)
 *   when the function is undefined or non-finite at x: division by
 *   zero, sqrt of a negative, log/ln of a non-positive value, 0^0,
 *   0 to a negative power, a negative base to a fractional power,
 *   or overflow.
 * - Unknown identifiers and unknown functions are rejected with a
 *   structured error ({ code: 'unknown-function' |
 *   'unknown-identifier', message }), never with a raw internal error.
 */

export type FunctionParseError = {
	code: 'empty' | 'invalid' | 'unknown-function' | 'unknown-identifier';
	/** Stable namespaced lookup key for the shared-errors catalogue
	 *  (src/i18n/errors/<locale>.json), e.g.
	 *  'function.unknown-function'. One key maps to exactly one
	 *  message; `code` is the coarse legacy code and several distinct
	 *  messages share 'invalid'. */
	key: string;
	message: string;
	/** Values for {placeholders} in a templated catalogue entry. */
	params?: Record<string, string>;
};

export type FunctionParseOutcome =
	| { ok: true; fn: ParsedFunction }
	| { ok: false; error: FunctionParseError };

export type RateFromFunctionResult =
	| { ok: true; value: number }
	| { ok: false; error: FunctionParseError };

/** A parsed function, ready to evaluate repeatedly at any x. */
export interface ParsedFunction {
	/** The source text, trimmed, exactly as parsed. */
	source: string;
	/** Value of f(x), or null when undefined / non-finite at x. */
	evaluate(x: number): number | null;
	/** True when f is defined and finite at x. */
	isDefinedAt(x: number): boolean;
}

/** Raised for a malformed expression; mapped to a structured error. */
class InvalidExpressionError extends Error {
	readonly code: FunctionParseError['code'];
	readonly key: string;
	readonly params?: Record<string, string>;
	constructor(code: FunctionParseError['code'], key: string, message: string, params?: Record<string, string>) {
		super(message);
		this.code = code;
		this.key = key;
		this.params = params;
	}
}

/** Cap on |exponent| and on input length so hostile input stays cheap. */
const MAX_EXPONENT = 1000;
const MAX_INPUT_LENGTH = 1000;

const KNOWN_FUNCTIONS = new Set([
	'sin',
	'cos',
	'tan',
	'sqrt',
	'abs',
	'log',
	'ln',
	'exp',
]);

const KNOWN_CONSTANTS: Record<string, number> = {
	pi: Math.PI,
	e: Math.E,
};

function emptyError(): FunctionParseError {
	return { code: 'empty', key: 'function.empty', message: 'Enter a function of x.' };
}

function invalidError(key: string, message = 'Enter a valid function, for example f(x) = x^2.'): FunctionParseError {
	return { code: 'invalid', key, message };
}

// ---------- Tokenizer ----------

type Token =
	| { type: 'number'; value: number }
	| { type: 'variable' }
	| { type: 'constant'; value: number }
	| { type: 'function'; name: string }
	| { type: 'operator'; value: '+' | '-' | '*' | '/' | '^' }
	| { type: 'lparen' }
	| { type: 'rparen' };

function tokenize(input: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;
	while (i < input.length) {
		const ch = input[i];
		if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
			i++;
			continue;
		}
		if ((ch >= '0' && ch <= '9') || ch === '.') {
			const match = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(input.slice(i));
			if (!match) {
				throw new InvalidExpressionError('invalid', 'function.bad-number', `Bad number near "${input.slice(i, i + 10)}".`, { near: input.slice(i, i + 10) });
			}
			const value = Number(match[0]);
			if (!Number.isFinite(value)) {
				throw new InvalidExpressionError('invalid', 'function.number-too-large', 'Number is too large.');
			}
			tokens.push({ type: 'number', value });
			i += match[0].length;
			continue;
		}
		if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
			const match = /^[A-Za-z]+/.exec(input.slice(i));
			// The regex above always matches here; guard for the type checker.
			if (!match) throw new InvalidExpressionError('invalid', 'function.unexpected-character', 'Unexpected character.');
			const name = match[0].toLowerCase();
			i += match[0].length;
			if (name === 'x') {
				tokens.push({ type: 'variable' });
				continue;
			}
			if (name in KNOWN_CONSTANTS) {
				tokens.push({ type: 'constant', value: KNOWN_CONSTANTS[name] });
				continue;
			}
			if (KNOWN_FUNCTIONS.has(name)) {
				tokens.push({ type: 'function', name });
				continue;
			}
			// Anything else that looks like a call is an unknown function;
			// a bare unknown word is an unknown identifier. Both are
			// rejected with a clear message — "eval" and "Function"
			// included: they are simply not in the whitelist.
			const next = input[i];
			if (next === '(') {
				throw new InvalidExpressionError(
					'unknown-function',
					'function.unknown-function',
					`Unknown function "${match[0]}". Supported functions: sin, cos, tan, sqrt, abs, log, ln, exp.`,
					{ name: match[0] },
				);
			}
			throw new InvalidExpressionError(
				'unknown-identifier',
				'function.unknown-identifier',
				`Unknown name "${match[0]}". Only the variable x is supported.`,
				{ name: match[0] },
			);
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
		throw new InvalidExpressionError('invalid', 'function.unexpected-character', `Unexpected character "${ch}".`, { char: ch });
	}
	return tokens;
}

// ---------- AST ----------

type Expr =
	| { type: 'number'; value: number }
	| { type: 'variable' }
	| { type: 'neg'; inner: Expr }
	| { type: 'binary'; op: '+' | '-' | '*' | '/'; left: Expr; right: Expr }
	| { type: 'power'; base: Expr; exponent: Expr }
	| { type: 'call'; name: string; arg: Expr };

function startsPrimary(token: Token | undefined): boolean {
	return (
		token !== undefined &&
		(token.type === 'number' ||
			token.type === 'variable' ||
			token.type === 'constant' ||
			token.type === 'function' ||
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
			throw new InvalidExpressionError('empty', 'function.empty-expression', 'Empty expression.');
		}
		const expr = this.parseExpr();
		if (this.pos !== this.tokens.length) {
			throw new InvalidExpressionError('invalid', 'function.unexpected-trailing-input', 'Unexpected trailing input.');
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
				// Implicit multiplication: "2x", "2(x+1)", "x sin(x)".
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
		// Right-associative: a^b^c parses as a^(b^c). The exponent is a
		// full factor so "2^-3" and "x^(1/2)" both work.
		const exponent = this.parseFactor();
		return { type: 'power', base, exponent };
	}

	private parsePrimary(): Expr {
		const token = this.next();
		if (!token) throw new InvalidExpressionError('invalid', 'function.unexpected-end', 'Unexpected end of expression.');
		if (token.type === 'number' || token.type === 'constant') {
			return { type: 'number', value: token.value };
		}
		if (token.type === 'variable') {
			return { type: 'variable' };
		}
		if (token.type === 'function') {
			const open = this.next();
			if (!open || open.type !== 'lparen') {
				throw new InvalidExpressionError(
					'invalid',
					'function.function-needs-parens',
					`Function "${token.name}" must be followed by parentheses.`,
					{ name: token.name },
				);
			}
			const arg = this.parseExpr();
			const closing = this.next();
			if (!closing || closing.type !== 'rparen') {
				throw new InvalidExpressionError('invalid', 'function.missing-closing-paren-after', `Missing closing parenthesis after "${token.name}".`, { name: token.name });
			}
			return { type: 'call', name: token.name, arg };
		}
		if (token.type === 'lparen') {
			const inner = this.parseExpr();
			const closing = this.next();
			if (!closing || closing.type !== 'rparen') {
				throw new InvalidExpressionError('invalid', 'function.missing-closing-paren', 'Missing closing parenthesis.');
			}
			return inner;
		}
		throw new InvalidExpressionError('invalid', 'function.unexpected-token', 'Unexpected token.');
	}
}

// ---------- Evaluation (floating-point; null = undefined / non-finite) ----------

/** Raised when evaluation hits a point where f is undefined. */
class UndefinedValueError extends Error {}

function applyFunction(name: string, arg: number): number {
	switch (name) {
		case 'sin':
			return Math.sin(arg);
		case 'cos':
			return Math.cos(arg);
		case 'tan':
			return Math.tan(arg);
		case 'sqrt':
			if (arg < 0) throw new UndefinedValueError();
			return Math.sqrt(arg);
		case 'abs':
			return Math.abs(arg);
		case 'log':
			if (arg <= 0) throw new UndefinedValueError();
			return Math.log10(arg);
		case 'ln':
			if (arg <= 0) throw new UndefinedValueError();
			return Math.log(arg);
		case 'exp':
			return Math.exp(arg);
		default:
			// Unreachable: the tokenizer only admits whitelisted names.
			throw new UndefinedValueError();
	}
}

function evaluateExpr(expr: Expr, x: number): number {
	switch (expr.type) {
		case 'number':
			return expr.value;
		case 'variable':
			return x;
		case 'neg':
			return -evaluateExpr(expr.inner, x);
		case 'binary': {
			const left = evaluateExpr(expr.left, x);
			const right = evaluateExpr(expr.right, x);
			switch (expr.op) {
				case '+':
					return left + right;
				case '-':
					return left - right;
				case '*':
					return left * right;
				case '/':
					if (right === 0) throw new UndefinedValueError();
					return left / right;
			}
			break;
		}
		case 'power': {
			const base = evaluateExpr(expr.base, x);
			const exponent = evaluateExpr(expr.exponent, x);
			if (Math.abs(exponent) > MAX_EXPONENT) throw new UndefinedValueError();
			if (base === 0 && exponent <= 0) throw new UndefinedValueError();
			const value = Math.pow(base, exponent);
			// Negative base to a fractional power is NaN: undefined.
			if (Number.isNaN(value)) throw new UndefinedValueError();
			return value;
		}
		case 'call': {
			const value = applyFunction(expr.name, evaluateExpr(expr.arg, x));
			if (Number.isNaN(value)) throw new UndefinedValueError();
			return value;
		}
	}
}

function evaluateAst(ast: Expr, x: number): number | null {
	if (!Number.isFinite(x)) return null;
	try {
		const value = evaluateExpr(ast, x);
		return Number.isFinite(value) ? value : null;
	} catch (error) {
		if (error instanceof UndefinedValueError) return null;
		return null;
	}
}

/** Strip an optional leading "f(x) =" prefix; the rest is the expression. */
function stripFunctionPrefix(raw: string): string {
	return raw.replace(/^\s*f\s*\(\s*x\s*\)\s*=\s*/i, '').trim();
}

// ---------- Public API ----------

/**
 * Parse `expr` into a reusable function. Never throws: every failure
 * is reported as { ok: false, error } with a user-facing message.
 */
export function parseFunction(raw: string): FunctionParseOutcome {
	if (raw.trim() === '') return { ok: false, error: emptyError() };
	const source = stripFunctionPrefix(raw);
	if (source === '') return { ok: false, error: emptyError() };
	if (source.length > MAX_INPUT_LENGTH) {
		return { ok: false, error: invalidError('function.too-long', 'That function is too long.') };
	}
	let ast: Expr;
	try {
		ast = new Parser(tokenize(source)).parse();
	} catch (error) {
		if (error instanceof InvalidExpressionError) {
			return { ok: false, error: { code: error.code, key: error.key, message: error.message, params: error.params } };
		}
		return { ok: false, error: invalidError('function.invalid') };
	}
	const fn: ParsedFunction = {
		source,
		evaluate(x: number): number | null {
			return evaluateAst(ast, x);
		},
		isDefinedAt(x: number): boolean {
			return evaluateAst(ast, x) !== null;
		},
	};
	return { ok: true, fn };
}

/**
 * Evaluate the expression `expr` at `x`, or null when the expression
 * does not parse or the function is undefined / non-finite at x.
 * Never throws.
 */
export function evaluate(expr: string, x: number): number | null {
	const parsed = parseFunction(expr);
	if (!parsed.ok) return null;
	return parsed.fn.evaluate(x);
}

/** True when `expr` parses and is defined and finite at `x`. */
export function isDefinedAt(expr: string, x: number): boolean {
	const parsed = parseFunction(expr);
	if (!parsed.ok) return false;
	return parsed.fn.isDefinedAt(x);
}

/**
 * Average rate of change [f(b) − f(a)] / (b − a) for a parsed function.
 * Fails when the endpoints are equal, the expression does not parse,
 * or f is undefined / non-finite at either endpoint. This is the
 * average rate only — never the instantaneous derivative.
 */
export function averageRateOfChangeFromFunction(
	expr: string,
	a: number,
	b: number,
): RateFromFunctionResult {
	if (!Number.isFinite(a) || !Number.isFinite(b)) {
		return { ok: false, error: invalidError('function.not-finite-endpoints', 'Enter finite interval endpoints.') };
	}
	if (a === b) {
		return {
			ok: false,
			error: { code: 'invalid', key: 'function.equal-endpoints', message: 'The interval endpoints must be different.' },
		};
	}
	const parsed = parseFunction(expr);
	if (!parsed.ok) return { ok: false, error: parsed.error };
	const fa = parsed.fn.evaluate(a);
	const fb = parsed.fn.evaluate(b);
	if (fa === null || fb === null) {
		return {
			ok: false,
			error: {
				code: 'invalid',
				key: 'function.undefined-at-endpoint',
				message: 'The function is undefined at one or both interval endpoints.',
			},
		};
	}
	const value = (fb - fa) / (b - a);
	if (!Number.isFinite(value)) {
		return {
			ok: false,
			error: {
				code: 'invalid',
				key: 'function.undefined-at-endpoint',
				message: 'The function is undefined at one or both interval endpoints.',
			},
		};
	}
	return { ok: true, value };
}

export interface SamplePoint {
	x: number;
	/** Null marks an x where f is undefined (domain gap), not a zero. */
	y: number | null;
}

/**
 * Sample a parsed function at `count` evenly spaced x values from
 * `from` to `to` inclusive. Points where f is undefined keep y: null
 * so a graph can break the line there instead of joining across a
 * discontinuity. Returns [] when the expression does not parse.
 */
export function sampleFunction(
	fn: ParsedFunction,
	from: number,
	to: number,
	count: number,
): SamplePoint[] {
	if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isInteger(count) || count < 1) {
		return [];
	}
	if (count === 1) return [{ x: from, y: fn.evaluate(from) }];
	const step = (to - from) / (count - 1);
	const points: SamplePoint[] = [];
	for (let i = 0; i < count; i++) {
		const x = from + step * i;
		points.push({ x, y: fn.evaluate(x) });
	}
	return points;
}

/**
 * Convenience wrapper: parse `expr` and sample it. Returns null when
 * the expression does not parse.
 */
export function sampleExpression(
	expr: string,
	from: number,
	to: number,
	count: number,
): SamplePoint[] | null {
	const parsed = parseFunction(expr);
	if (!parsed.ok) return null;
	return sampleFunction(parsed.fn, from, to, count);
}
