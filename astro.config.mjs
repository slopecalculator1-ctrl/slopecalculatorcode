// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { LOCALE_CODES } from './src/i18n/locales.ts';

const sitemapLocales = Object.fromEntries(LOCALE_CODES.map((l) => [l, l]));

/**
 * Unprefixed (default-locale) URL for a sitemap URL: strips a leading
 * locale segment, e.g. https://calculatorslope.com/es/slope-percentage-calculator/
 * -> https://calculatorslope.com/slope-percentage-calculator/ (EN pages
 * are unchanged). This is the URL the hreflang x-default points at.
 * (Copied from the LCM implementation.)
 * @param {string} url
 */
function defaultLocaleUrl(url) {
	const parsed = new URL(url);
	const segments = parsed.pathname.split('/').filter(Boolean);
	if (segments.length > 0 && LOCALE_CODES.includes(segments[0])) {
		segments.shift();
	}
	parsed.pathname = segments.length > 0 ? `/${segments.join('/')}/` : '/';
	return parsed.href;
}

// https://astro.build/config
export default defineConfig({
	site: 'https://calculatorslope.com',
	trailingSlash: 'always',
	i18n: {
		defaultLocale: 'en',
		locales: LOCALE_CODES,
		// NOTE (Phase 1): the LCM config pairs prefixDefaultLocale: false
		// with redirectToDefaultLocale: true, but Astro 7.4.14 rejects
		// that combination as a fatal config error (LCM runs Astro 5).
		// redirectToDefaultLocale is a server-side redirect and a no-op
		// for this static build — there are no /en/ routes to redirect
		// from — so it is false here. The routing that matters,
		// prefixDefaultLocale: false (EN stays unprefixed), is kept.
		routing: { prefixDefaultLocale: false, redirectToDefaultLocale: false },
	},
	integrations: [
		sitemap({
			filter: (page) => !page.includes('/404'),
			i18n: { defaultLocale: 'en', locales: sitemapLocales },
			// x-default on every URL (the unprefixed EN URL, matching the
			// in-page hreflang x-default). No <lastmod> is emitted: no
			// reliable per-page modification dates exist, and stamping
			// the build date on every URL would fabricate one.
			serialize: (item) => {
				const enUrl =
					item.links?.find((link) => link.lang === 'en')?.url ??
					defaultLocaleUrl(item.url);
				return {
					...item,
					links: [{ url: enUrl, lang: 'x-default' }, ...(item.links ?? [])],
					lastmod: undefined,
				};
			},
		}),
	],
});
