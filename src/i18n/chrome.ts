/**
 * chrome.ts — header / footer / layout strings ("chrome") per locale.
 *
 * One file per locale at src/i18n/chrome/<locale>.json, following the
 * ChromeContent schema in content.ts. Unlike page content, chrome
 * FALLS BACK to English when a locale file is missing: chrome is
 * layout furniture, and a missing file must never break a page build.
 * (Page content itself never falls back — see pages.ts.)
 */
import type { ChromeContent } from "./content.ts";
import { DEFAULT_LOCALE } from "./locales.ts";

const modules = import.meta.glob<{ default: ChromeContent }>(
  "./chrome/*.json",
  { eager: true },
);

const byLocale = new Map<string, ChromeContent>();
for (const [path, mod] of Object.entries(modules)) {
  const code = path.split("/").pop()!.replace(".json", "");
  byLocale.set(code, mod.default);
}

/** Chrome strings for a locale; English when the file is missing. */
export function getChrome(locale: string): ChromeContent {
  const chrome = byLocale.get(locale) ?? byLocale.get(DEFAULT_LOCALE);
  if (!chrome) throw new Error("Missing EN chrome content (src/i18n/chrome/en.json)");
  return chrome;
}

/** True when a real chrome JSON file exists for this locale. */
export function chromeHasLocale(locale: string): boolean {
  return byLocale.has(locale);
}
