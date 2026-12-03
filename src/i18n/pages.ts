/**
 * pages.ts — translated-page registry + content loader.
 *
 * PAGE_SLUGS lists every page that may be translated: "" is the
 * homepage, then the 27 sub-calculator slugs, then "calculators"
 * (the directory). Trust pages (About, Contact, Editorial Policy,
 * Privacy, Terms) are NOT listed — they stay English and are never
 * translated.
 *
 * NO English fallback: getPageContent() returns undefined when a
 * locale's JSON does not exist, and getStaticPaths only emits
 * (locale, page) pairs where the JSON exists. A non-English page is
 * therefore only ever built from its own real translation.
 */
import type { PageContent } from "./content.ts";
import { DEFAULT_LOCALE } from "./locales.ts";

export const PAGE_SLUGS = [
  "",
  "ada-ramp-calculator",
  "average-rate-change-calculator",
  "desmos-slope-calculator",
  "drainage-slope-calculator",
  "feet-inches-slope-calculator",
  "golf-slope-calculator",
  "height-distance-slope-calculator",
  "landscape-slope-calculator",
  "line-equation-calculator",
  "linear-regression-calculator",
  "metric-slope-calculator",
  "numpy-slope-calculator",
  "parallel-perpendicular-line-calculator",
  "pipe-slope-calculator",
  "point-slope-form-calculator",
  "qgis-slope-calculator",
  "ramp-slope-calculator",
  "rise-over-run-calculator",
  "road-slope-calculator",
  "roof-pitch-calculator",
  "slope-conversion-calculator",
  "slope-grade-calculator",
  "slope-intercept-form-calculator",
  "slope-percentage-calculator",
  "slope-ratio-calculator",
  "slope-to-degrees-calculator",
  "table-slope-calculator",
  "calculators",
] as const;

export type PageSlug = (typeof PAGE_SLUGS)[number];

export function isPageSlug(slug: string): slug is PageSlug {
  return (PAGE_SLUGS as readonly string[]).includes(slug);
}

/** Directory name for a slug's JSON files ("" -> "home"). */
export function pageDir(slug: string): string {
  return slug === "" ? "home" : slug;
}

/**
 * Locale-prefix an internal path for a translated page.
 *
 * Only paths that point at a translated page are prefixed: the locale
 * homepage ("/"), the directory ("/calculators/") and the calculator
 * slugs in PAGE_SLUGS. Trust-page paths (/about/, /contact/,
 * /editorial-policy/, /privacy-policy/, /terms-of-use/) are returned
 * unchanged — they have no translation. Fragment-only suffixes are
 * preserved ("/#types-of-slope" -> "/es/#types-of-slope").
 * Returns the input unchanged for EN, or when isTranslated is false.
 */
export function localizePath(
  href: string,
  locale: string,
  isTranslated: boolean,
): string {
  if (!isTranslated || locale === DEFAULT_LOCALE) return href;
  const [pathPart, fragment] = href.split("#");
  const clean = (pathPart ?? "").replace(/^\/|\/$/g, "");
  const isTranslatedTarget =
    clean === "" || (PAGE_SLUGS as readonly string[]).includes(clean);
  if (!isTranslatedTarget) return href;
  const prefixed = clean === "" ? `/${locale}/` : `/${locale}/${clean}/`;
  return fragment ? `${prefixed}#${fragment}` : prefixed;
}

const modules = import.meta.glob<{ default: PageContent }>(
  "./pages/*/*.json",
  { eager: true },
);

const byPage = new Map<string, Map<string, PageContent>>();
for (const [path, mod] of Object.entries(modules)) {
  const parts = path.split("/");
  const dir = parts[parts.length - 2]!;
  const code = parts[parts.length - 1]!.replace(".json", "");
  const slug = dir === "home" ? "" : dir;
  let perLocale = byPage.get(slug);
  if (!perLocale) {
    perLocale = new Map();
    byPage.set(slug, perLocale);
  }
  perLocale.set(code, mod.default);
}

/** Page content for a slug + locale, or undefined when that locale's
 *  JSON does not exist. No fallback to English: callers must only
 *  request pairs that pageHasLocale() confirms. */
export function getPageContent(
  slug: string,
  locale: string,
): PageContent | undefined {
  return byPage.get(slug)?.get(locale);
}

/** True when a real JSON file exists for this slug + locale. */
export function pageHasLocale(slug: string, locale: string): boolean {
  return byPage.get(slug)?.has(locale) ?? false;
}

/** Locales that have a real JSON file for this slug. */
export function pageLocales(slug: string): string[] {
  return [...(byPage.get(slug)?.keys() ?? [])];
}

/** EN content for a slug; throws when the EN file is missing, because
 *  every translated page must have an EN source. */
export function getEnglishContent(slug: string): PageContent {
  const content = byPage.get(slug)?.get(DEFAULT_LOCALE);
  if (!content) throw new Error(`Missing EN page content for "${slug}"`);
  return content;
}
