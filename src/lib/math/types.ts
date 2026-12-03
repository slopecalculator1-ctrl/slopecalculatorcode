import type { Fraction } from './fraction.js';
export interface Point { x: Fraction; y: Fraction; }
export type SlopeKind = 'positive' | 'negative' | 'zero' | 'undefined' | 'identical';
export interface SlopeResult {
  kind: SlopeKind;
  rise: Fraction;
  run: Fraction;
  slope: Fraction | null;
  decimal: number | null;
  percent: number | null;
  signedAngleDeg: number | null;
  classification: string;
}
export interface LineEquation {
  slopeIntercept: string | null;
  standard: string;
  pointSlope: string | null;
  slope: Fraction | null;
  yIntercept: Fraction | null;
  xIntercept: Fraction | null;
}
export interface Step { title: string; formula?: string; substitution?: string; detail: string; result?: string; }
export type ParseError = {
  /** Coarse code, kept for backward compatibility (existing tests
   *  assert it). Several distinct messages share 'invalid'. */
  code: 'empty' | 'invalid' | 'zero-denominator' | 'too-large';
  /** Stable namespaced lookup key for the shared-errors catalogue
   *  (src/i18n/errors/<locale>.json), e.g. 'parse.invalid' or
   *  'rate.equal-endpoints'. One key maps to exactly one message;
   *  translators translate the catalogue, never this string. */
  key: string;
  /** English text (kept byte-identical). Used as the fallback when
   *  the catalogue has no entry for `key`. */
  message: string;
  /** Values for {placeholders} in a templated catalogue entry. */
  params?: Record<string, string>;
};
export type ParseOutcome = { ok: true; value: Fraction } | { ok: false; error: ParseError };
