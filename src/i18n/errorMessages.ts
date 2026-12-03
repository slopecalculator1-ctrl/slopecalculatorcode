/**
 * errorMessages.ts — pure helpers for the shared-errors catalogue.
 *
 * Deliberately free of import.meta.glob and JSON imports so that
 * calculator libs (which plain-Node tools such as the dump script
 * import) can use it: the catalogue itself lives in
 * src/i18n/errors/<locale>.json and is loaded by src/i18n/errors.ts
 * (Vite-only, like pages.ts / chrome.ts).
 */

/** Flat map: stable namespaced key -> message (may contain
 *  {placeholders} filled from the error's `params`). */
export type SharedErrors = Record<string, string>;

/** The shape every math error object carries (ParseError,
 *  FunctionParseError, TableValidation's error branch). */
export interface MathError {
  key: string;
  message: string;
  params?: Record<string, string>;
}

/** Fill {placeholders} in a template from values keyed by name. */
export function fillErrorTemplate(
  template: string,
  params: Record<string, string> = {},
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => params[key] ?? `{${key}}`);
}

/** Message for one catalogue key, or `fallback` when the catalogue
 *  has no entry for it. */
export function resolveErrorMessage(
  errors: SharedErrors,
  key: string,
  fallback: string,
  params: Record<string, string> = {},
): string {
  const template = errors[key];
  if (template === undefined) return fallback;
  return fillErrorTemplate(template, params);
}

/** Localised message for a math error object: the catalogue entry
 *  for its `key`, with {placeholders} filled from its `params`;
 *  the error's own English message when the key is not catalogued
 *  (an empty catalogue therefore renders English). */
export function resolveMathError(errors: SharedErrors, error: MathError): string {
  return resolveErrorMessage(errors, error.key, error.message, error.params ?? {});
}
