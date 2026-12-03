/**
 * locales.ts — the 18 locales for CalculatorSlope.
 *
 * Mirrors the LCM implementation (src/i18n/locales.ts), plus an
 * `htmlLang` field per locale: the BCP 47 tag used for <html lang>,
 * JSON-LD inLanguage and hreflang-adjacent metadata. `ogLocale` is the
 * Open Graph locale tag (underscore form). Arabic is the only RTL
 * locale. Portuguese is pt-BR, matching the site's existing convention.
 */

export interface LocaleInfo {
  code: string;
  /** Native name, shown as-is in the language switcher. Never translated. */
  name: string;
  dir: "ltr" | "rtl";
  ogLocale: string;
  /** BCP 47 tag for <html lang> and JSON-LD inLanguage. */
  htmlLang: string;
}

export const DEFAULT_LOCALE = "en";

export const LOCALES: LocaleInfo[] = [
  { code: "en", name: "English", dir: "ltr", ogLocale: "en_US", htmlLang: "en-US" },
  { code: "hi", name: "हिन्दी", dir: "ltr", ogLocale: "hi_IN", htmlLang: "hi-IN" },
  { code: "es", name: "Español", dir: "ltr", ogLocale: "es_ES", htmlLang: "es-ES" },
  { code: "ru", name: "Русский", dir: "ltr", ogLocale: "ru_RU", htmlLang: "ru-RU" },
  { code: "fr", name: "Français", dir: "ltr", ogLocale: "fr_FR", htmlLang: "fr-FR" },
  { code: "de", name: "Deutsch", dir: "ltr", ogLocale: "de_DE", htmlLang: "de-DE" },
  { code: "it", name: "Italiano", dir: "ltr", ogLocale: "it_IT", htmlLang: "it-IT" },
  { code: "pt", name: "Português", dir: "ltr", ogLocale: "pt_BR", htmlLang: "pt-BR" },
  { code: "bn", name: "বাংলা", dir: "ltr", ogLocale: "bn_IN", htmlLang: "bn-IN" },
  { code: "ja", name: "日本語", dir: "ltr", ogLocale: "ja_JP", htmlLang: "ja-JP" },
  { code: "ko", name: "한국어", dir: "ltr", ogLocale: "ko_KR", htmlLang: "ko-KR" },
  { code: "ms", name: "Bahasa Melayu", dir: "ltr", ogLocale: "ms_MY", htmlLang: "ms-MY" },
  { code: "pl", name: "Polski", dir: "ltr", ogLocale: "pl_PL", htmlLang: "pl-PL" },
  { code: "id", name: "Bahasa Indonesia", dir: "ltr", ogLocale: "id_ID", htmlLang: "id-ID" },
  { code: "ar", name: "العربية", dir: "rtl", ogLocale: "ar_SA", htmlLang: "ar-SA" },
  { code: "bg", name: "Български", dir: "ltr", ogLocale: "bg_BG", htmlLang: "bg-BG" },
  { code: "tr", name: "Türkçe", dir: "ltr", ogLocale: "tr_TR", htmlLang: "tr-TR" },
  { code: "sv", name: "Svenska", dir: "ltr", ogLocale: "sv_SE", htmlLang: "sv-SE" },
];

export const LOCALE_CODES = LOCALES.map((l) => l.code);

export function localeInfo(code: string): LocaleInfo {
  return LOCALES.find((l) => l.code === code) ?? LOCALES[0]!;
}

export function isLocaleCode(code: string): boolean {
  return LOCALE_CODES.includes(code);
}
