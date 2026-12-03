/**
 * errors.ts — shared user-facing error messages from src/lib/math.
 *
 * One file per locale at src/i18n/errors/<locale>.json: a flat map
 * from a stable namespaced key to the message in that locale.
 * The EN file is the source of truth — every value in it is copied
 * byte-identically from the English string the math module produces
 * today (see the inventory in src/i18n/README.md).
 *
 * How it works:
 * - Every math error object carries `key` (e.g. 'parse.invalid',
 *   'rate.equal-endpoints') plus the English `message` and, for
 *   templated messages, `params` (e.g. { name: 'foo' }). `code` is
 *   the coarse legacy code and is NOT unique — several distinct
 *   messages share 'invalid' — so never look a message up by code.
 * - `resolveMathError(errors, error)` returns
 *   errors[error.key] with {placeholders} filled from error.params,
 *   falling back to error.message (the English text) when the
 *   catalogue has no entry for the key. A missing translation can
 *   therefore never break a calculator: it renders English.
 * - `getErrors(locale)` falls back to EN when a locale file is
 *   missing, exactly like getChrome().
 *
 * NOTE: the glob below is Vite-only, exactly like pages.ts and
 * chrome.ts — this module must only be imported from Astro
 * components / PageRenderer, never from a calculator lib. Libs
 * import the pure helpers from ./errorMessages.ts instead, and take
 * the catalogue as an `errors` parameter (defaulting to {} — the
 * English fallback); the component passes the locale catalogue in.
 * Importing this file from plain Node (e.g. the dump script) fails
 * at the glob, by design.
 *
 * Wiring a calculator (the homepage is the worked example):
 * 1. The component takes an `errors` prop (default EN_ERRORS) and
 *    serialises it into a <script type="application/json"> block,
 *    next to the calculator strings block.
 * 2. Its init function takes `errors = {}` as an optional last
 *    parameter and passes it to every place that renders a math
 *    error: `resolveMathError(errors, parsed.error)` instead of
 *    `parsed.error.message`.
 * 3. PageRenderer passes the page locale's errors to every mapped
 *    calculator component as the `errors` prop.
 */
import { DEFAULT_LOCALE } from "./locales.ts";
import type { SharedErrors } from "./errorMessages.ts";

export type { SharedErrors, MathError } from "./errorMessages.ts";
export {
  fillErrorTemplate,
  resolveErrorMessage,
  resolveMathError,
} from "./errorMessages.ts";

const modules = import.meta.glob<{ default: SharedErrors }>(
  "./errors/*.json",
  { eager: true },
);

const byLocale = new Map<string, SharedErrors>();
for (const [path, mod] of Object.entries(modules)) {
  const code = path.split("/").pop()!.replace(".json", "");
  byLocale.set(code, mod.default);
}

/** Error catalogue for a locale; English when the file is missing. */
export function getErrors(locale: string): SharedErrors {
  const errors = byLocale.get(locale) ?? byLocale.get(DEFAULT_LOCALE);
  if (!errors) throw new Error("Missing EN error catalogue (src/i18n/errors/en.json)");
  return errors;
}

/** True when a real errors JSON file exists for this locale. */
export function errorsHasLocale(locale: string): boolean {
  return byLocale.has(locale);
}

/** The English catalogue, for component defaults (init functions
 *  take `errors = {}` and the component passes this in). */
export const EN_ERRORS: SharedErrors = getErrors(DEFAULT_LOCALE);
