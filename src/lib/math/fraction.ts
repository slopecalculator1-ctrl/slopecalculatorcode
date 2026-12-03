/**
 * Immutable exact rational number, backed by BigInt.
 *
 * Invariants (maintained by the constructor):
 * - The fraction is always stored reduced (numerator and denominator
 *   divided by their greatest common divisor).
 * - The sign lives on the numerator; the denominator is always positive.
 * - Zero is stored as 0/1, never as e.g. "0/5".
 */

function absBig(n: bigint): bigint {
  return n < 0n ? -n : n;
}

function gcdBig(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export class Fraction {
  readonly numerator: bigint;
  readonly denominator: bigint;

  constructor(n: number | string | bigint, d: number | string | bigint = 1) {
    let num: bigint;
    let den: bigint;

    if (typeof n === 'string' && (n.includes('/') || n.includes('.'))) {
      // Convenience: "3/4" or "0.75" as a single string argument.
      if (d !== 1 && d !== 1n && d !== '1') {
        throw new Error('Pass a denominator only with an integer numerator.');
      }
      if (n.includes('/')) {
        const parts = n.split('/');
        if (parts.length !== 2) throw new Error(`Invalid fraction string: "${n}".`);
        num = Fraction.parseIntegerString(parts[0].trim());
        den = Fraction.parseIntegerString(parts[1].trim());
      } else {
        const f = Fraction.fromDecimalString(n.trim());
        num = f.numerator;
        den = f.denominator;
      }
    } else {
      num = Fraction.toIntegerBigInt(n, 'numerator');
      den = Fraction.toIntegerBigInt(d, 'denominator');
    }

    if (den === 0n) {
      throw new RangeError('Denominator cannot be zero.');
    }
    if (num === 0n) {
      this.numerator = 0n;
      this.denominator = 1n;
      return;
    }
    // Sign on the numerator, denominator positive.
    if (den < 0n) {
      num = -num;
      den = -den;
    }
    const g = gcdBig(num, den);
    this.numerator = num / g;
    this.denominator = den / g;
  }

  private static parseIntegerString(s: string): bigint {
    if (!/^[+-]?\d+$/.test(s)) {
      throw new Error(`Invalid integer string: "${s}".`);
    }
    return BigInt(s);
  }

  private static toIntegerBigInt(value: number | string | bigint, label: string): bigint {
    if (typeof value === 'bigint') return value;
    if (typeof value === 'number') {
      if (!Number.isInteger(value)) {
        throw new RangeError(`${label} must be an integer, got ${value}.`);
      }
      return BigInt(value);
    }
    return Fraction.parseIntegerString(value.trim());
  }

  /**
   * Build a Fraction from a decimal string such as "0.75" -> 3/4
   * or "-2.5" -> -5/2. At most 12 decimal places are accepted;
   * more than that throws a RangeError.
   */
  static fromDecimalString(s: string): Fraction {
    const trimmed = s.trim();
    const m = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(trimmed);
    if (!m) {
      throw new Error(`Invalid decimal string: "${s}".`);
    }
    const sign = m[1] === '-' ? -1n : 1n;
    const intPart = m[2] ?? '';
    const fracPart = m[3] ?? m[4] ?? '';
    if (fracPart.length > 12) {
      throw new RangeError('At most 12 decimal places are supported.');
    }
    const scale = 10n ** BigInt(fracPart.length);
    const intVal = intPart === '' ? 0n : BigInt(intPart);
    const fracVal = fracPart === '' ? 0n : BigInt(fracPart);
    const num = sign * (intVal * scale + fracVal);
    return new Fraction(num, scale);
  }

  add(other: Fraction): Fraction {
    return new Fraction(
      this.numerator * other.denominator + other.numerator * this.denominator,
      this.denominator * other.denominator,
    );
  }

  sub(other: Fraction): Fraction {
    return new Fraction(
      this.numerator * other.denominator - other.numerator * this.denominator,
      this.denominator * other.denominator,
    );
  }

  mul(other: Fraction): Fraction {
    return new Fraction(
      this.numerator * other.numerator,
      this.denominator * other.denominator,
    );
  }

  div(other: Fraction): Fraction {
    if (other.numerator === 0n) {
      throw new RangeError('Division by zero.');
    }
    return new Fraction(
      this.numerator * other.denominator,
      this.denominator * other.numerator,
    );
  }

  neg(): Fraction {
    return new Fraction(-this.numerator, this.denominator);
  }

  abs(): Fraction {
    return this.numerator < 0n
      ? new Fraction(-this.numerator, this.denominator)
      : this;
  }

  isZero(): boolean {
    return this.numerator === 0n;
  }

  isInteger(): boolean {
    return this.denominator === 1n;
  }

  isNegative(): boolean {
    return this.numerator < 0n;
  }

  equals(other: Fraction): boolean {
    return this.numerator === other.numerator && this.denominator === other.denominator;
  }

  compareTo(other: Fraction): -1 | 0 | 1 {
    const left = this.numerator * other.denominator;
    const right = other.numerator * this.denominator;
    if (left < right) return -1;
    if (left > right) return 1;
    return 0;
  }

  toNumber(): number {
    return Number(this.numerator) / Number(this.denominator);
  }

  toString(): string {
    if (this.denominator === 1n) return this.numerator.toString();
    return `${this.numerator.toString()}/${this.denominator.toString()}`;
  }

  /**
   * Decimal rendering rounded to `places` decimal places (default 6),
   * with trailing zeros trimmed, e.g. 1/2 -> "0.5", 1/3 -> "0.333333",
   * 2 -> "2", -1/8 -> "-0.125".
   */
  toDecimalString(places = 6): string {
    if (!Number.isInteger(places) || places < 0) {
      throw new RangeError('places must be a non-negative integer.');
    }
    const negative = this.numerator < 0n;
    const num = absBig(this.numerator);
    const den = this.denominator;
    const scale = 10n ** BigInt(places);
    // Round half up at the (places+1)-th digit.
    let scaled = (num * scale) / den;
    const remainder = (num * scale) % den;
    if (remainder * 2n >= den) scaled += 1n;
    const intPart = scaled / scale;
    const fracPart = scaled % scale;
    let out: string;
    if (places === 0 || fracPart === 0n) {
      out = intPart.toString();
    } else {
      const fracStr = fracPart.toString().padStart(places, '0').replace(/0+$/, '');
      out = fracStr === '' ? intPart.toString() : `${intPart.toString()}.${fracStr}`;
    }
    if (negative && scaled !== 0n) return `-${out}`;
    return out;
  }
}
