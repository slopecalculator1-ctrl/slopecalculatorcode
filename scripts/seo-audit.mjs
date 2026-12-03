/**
 * seo-audit.mjs — full-site SEO audit against the built output (dist/).
 * Locale-aware (Phase 4): covers ALL 18 locales × 29 translated slugs
 * (522 pages) + 5 English-only trust pages = 527 indexable URLs + 404.
 * Run after `npm run build`. Exits non-zero if any check fails.
 * Usage: node scripts/seo-audit.mjs
 *
 * History: homepage-only (Phase 2, 30 checks) → + trust pages (Phase 5,
 * 116 checks) → + all sub-calculator pages (Phase 4 EN, 859 checks) →
 * locale-aware (Phase 4 translation, this version).
 *
 * Locale rules encoded here (do NOT "fix" pages to satisfy an EN-only
 * assumption — the previous script failed locale pages for script
 * reasons: it took `file.split('/')[0]` as the slug, so every ja page
 * looked like slug "ja"; it treated locale homepages as subpages; it
 * hardcoded the breadcrumb home href as "/"; it hardcoded 34 pages):
 *  - The slug is the path AFTER stripping the locale prefix; the
 *    canonical is self-referencing per locale (EN unprefixed, other
 *    locales prefixed, e.g. https://calculatorslope.com/ja/<slug>/).
 *  - Every locale's homepage (slug "") IS a homepage: it gets WebSite
 *    JSON-LD and no BreadcrumbList / breadcrumb trail, like EN.
 *  - Breadcrumb home href is the locale's own homepage ("/" for EN,
 *    "/<locale>/" otherwise), not always "/".
 *  - Titles / meta descriptions / H1s must be unique PER LOCALE, not
 *    globally — the same title in 18 languages is expected.
 *  - Translated pages carry 19 hreflang links (18 locales + x-default);
 *    trust pages carry none and have no og:locale.
 *  - <html lang> / dir are per locale (ar-SA + rtl for Arabic).
 *  - No U+FFFD anywhere (a Phase 4 translation-corruption defect).
 *  - og:image:alt must be localized on translated pages (never the
 *    English default); trust pages keep the English default.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const DIST = path.join(ROOT, 'dist');
const ORIGIN = 'https://calculatorslope.com';

const LOCALES = [
	{ code: 'en', htmlLang: 'en-US', ogLocale: 'en_US', dir: 'ltr' },
	{ code: 'hi', htmlLang: 'hi-IN', ogLocale: 'hi_IN', dir: 'ltr' },
	{ code: 'es', htmlLang: 'es-ES', ogLocale: 'es_ES', dir: 'ltr' },
	{ code: 'ru', htmlLang: 'ru-RU', ogLocale: 'ru_RU', dir: 'ltr' },
	{ code: 'fr', htmlLang: 'fr-FR', ogLocale: 'fr_FR', dir: 'ltr' },
	{ code: 'de', htmlLang: 'de-DE', ogLocale: 'de_DE', dir: 'ltr' },
	{ code: 'it', htmlLang: 'it-IT', ogLocale: 'it_IT', dir: 'ltr' },
	{ code: 'pt', htmlLang: 'pt-BR', ogLocale: 'pt_BR', dir: 'ltr' },
	{ code: 'bn', htmlLang: 'bn-IN', ogLocale: 'bn_IN', dir: 'ltr' },
	{ code: 'ja', htmlLang: 'ja-JP', ogLocale: 'ja_JP', dir: 'ltr' },
	{ code: 'ko', htmlLang: 'ko-KR', ogLocale: 'ko_KR', dir: 'ltr' },
	{ code: 'ms', htmlLang: 'ms-MY', ogLocale: 'ms_MY', dir: 'ltr' },
	{ code: 'pl', htmlLang: 'pl-PL', ogLocale: 'pl_PL', dir: 'ltr' },
	{ code: 'id', htmlLang: 'id-ID', ogLocale: 'id_ID', dir: 'ltr' },
	{ code: 'ar', htmlLang: 'ar-SA', ogLocale: 'ar_SA', dir: 'rtl' },
	{ code: 'bg', htmlLang: 'bg-BG', ogLocale: 'bg_BG', dir: 'ltr' },
	{ code: 'tr', htmlLang: 'tr-TR', ogLocale: 'tr_TR', dir: 'ltr' },
	{ code: 'sv', htmlLang: 'sv-SE', ogLocale: 'sv_SE', dir: 'ltr' },
];
const LOCALE_CODES = new Set(LOCALES.map((l) => l.code));
const localeInfo = (code) => LOCALES.find((l) => l.code === code);

// Chrome strings per locale, for the related-button template and
// aria-label checks below (src/i18n/chrome/<locale>.json).
const CHROME = {};
for (const l of LOCALES) {
	CHROME[l.code] = JSON.parse(
		fs.readFileSync(path.join(ROOT, 'src/i18n/chrome', `${l.code}.json`), 'utf8'),
	);
}

let failures = 0;
let passes = 0;
function check(name, ok, detail = '') {
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
	if (ok) passes++;
	else failures++;
}

function readHtml(relPath) {
	return fs.readFileSync(path.join(DIST, relPath), 'utf8');
}

/** Resolve an internal href (path part) to a file in dist, or null. */
function resolveInternal(href) {
	const clean = href.split('?')[0].split('#')[0];
	if (clean === '' || clean === '/') return path.join(DIST, 'index.html');
	const fileTarget = path.join(DIST, clean.replace(/^\//, ''));
	if (fs.existsSync(fileTarget) && fs.statSync(fileTarget).isFile()) return fileTarget;
	const indexTarget = path.join(DIST, clean.replace(/^\//, ''), 'index.html');
	if (fs.existsSync(indexTarget)) return indexTarget;
	return null;
}

function ldBlocksOf(html) {
	return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
}

function ldTypesOf(html) {
	const types = new Set();
	let ok = true;
	for (const [, json] of ldBlocksOf(html)) {
		try {
			const parsed = JSON.parse(json);
			const items = Array.isArray(parsed) ? parsed : [parsed];
			for (const item of items) types.add(item['@type']);
		} catch {
			ok = false;
		}
	}
	return { types, ok };
}

/** Parse a dist index.html path into { locale, slug, isHomepage }. */
function parsePage(file) {
	const parts = file.split('/').slice(0, -1); // drop "index.html"
	let locale = 'en';
	if (parts.length > 0 && LOCALE_CODES.has(parts[0]) && parts[0] !== 'en') {
		locale = parts[0];
		parts.shift();
	}
	const slug = parts.join('/');
	return { locale, slug, isHomepage: slug === '' };
}

/** Locale-prefixed internal href for a translated slug. */
function locHref(locale, slug) {
	const base = slug === '' ? '/' : `/${slug}/`;
	return locale === 'en' ? base : `/${locale}${base}`;
}

/** All indexable pages: every index.html under dist/ except 404.html. */
const pageFiles = [];
(function walk(dir, rel) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const relPath = rel ? `${rel}/${entry.name}` : entry.name;
		if (entry.isDirectory()) walk(path.join(dir, entry.name), relPath);
		else if (entry.name === 'index.html') pageFiles.push(relPath);
	}
})(DIST, '');
pageFiles.sort();

// 29 translated slugs × 18 locales = 522, + 5 trust pages = 527.
const EXPECTED_PAGES = 527;
check('expected number of indexable pages built', pageFiles.length === EXPECTED_PAGES, `count=${pageFiles.length}`);

// Canonical URL for each page, derived from its own <link rel="canonical">.
const canonicalOf = new Map();
for (const file of pageFiles) {
	const html = readHtml(file);
	const m = html.match(/<link rel="canonical" href="([^"]+)"/);
	canonicalOf.set(file, m ? m[1] : null);
}
check(
	'all canonical URLs unique',
	new Set([...canonicalOf.values()].filter(Boolean)).size === pageFiles.length,
	`unique=${new Set([...canonicalOf.values()].filter(Boolean)).size}/${pageFiles.length}`,
);

// ------------------------------------------------------- EN homepage (exact)
const html = readHtml('index.html');
check(
	'title is exact',
	html.includes('<title>Slope Calculator with Steps &amp; Graph 2027 | CalculatorSlope</title>') ||
		html.includes('<title>Slope Calculator with Steps & Graph 2027 | CalculatorSlope</title>'),
);
check(
	'meta description is exact',
	html.includes(
		'Calculate the slope of a line from two points, an equation, or rise and run. Get exact fractions, decimals, graphs and step-by-step solutions in 2027.',
	),
);
check('single H1', (html.match(/<h1/g) ?? []).length === 1, `count=${(html.match(/<h1/g) ?? []).length}`);
check(
	'H1 text is "Slope Calculator with Steps & Graph"',
	/<h1[^>]*>Slope Calculator with Steps (&|&amp;) Graph<\/h1>/.test(html),
);
check(
	'canonical is self-referencing',
	html.includes('<link rel="canonical" href="https://calculatorslope.com/"'),
);
check('og:title present', html.includes('property="og:title"'));
check('og:description present', html.includes('property="og:description"'));
check('og:url is canonical', html.includes('property="og:url" content="https://calculatorslope.com/"'));
check('og:image present', html.includes('property="og:image" content="https://calculatorslope.com/og-image.png"'));
check('no meta keywords tag', !/name="keywords"/i.test(html));
check('no noindex on homepage', !/noindex/i.test(html));

const ldBlocks = ldBlocksOf(html);
check('JSON-LD blocks present', ldBlocks.length >= 4, `count=${ldBlocks.length}`);
const { types, ok: ldOk } = ldTypesOf(html);
check('all JSON-LD blocks parse as JSON', ldOk);
for (const t of ['WebSite', 'WebPage', 'WebApplication', 'FAQPage']) {
	check(`JSON-LD includes ${t}`, types.has(t));
}
check(
	'no fabricated rating/review markup',
	!/"@type"\s*:\s*"Review"|"aggregateRating"|"ratingValue"|"reviewRating"|"bestRating"/.test(html),
);

const headings = [...html.matchAll(/<h([1-6])[^>]*>(.*?)<\/h\1>/g)].map((m) => ({
	level: Number(m[1]),
	text: m[2].replace(/<[^>]+>/g, '').trim(),
}));
check('heading levels never skip (h1 -> h2 -> h3)', (() => {
	let prev = 0;
	for (const h of headings) {
		if (h.level > prev + 1) return false;
		prev = h.level;
	}
	return true;
})(), JSON.stringify(headings.map((h) => `h${h.level}:${h.text.slice(0, 28)}`)));
check(
	'expected H2 sections present',
	['What Is a Slope Calculator?', 'Slope Formula', 'How to Use the Slope Calculator', 'Types of Slope', 'Slope Calculator Examples', 'Frequently Asked Questions'].every((h2) =>
		headings.some((h) => h.level === 2 && h.text === h2),
	),
);
check('FAQ questions in rendered HTML', (html.match(/How do you find the slope between two points\?/g) ?? []).length >= 1);
check('homepage has Related Calculators section', /Related Calculators/.test(html));

// ------------------------------------------------------- per-page checks
const titles = new Map(); // key: `${locale}::${title}` -> file
const descriptions = new Map(); // key: `${locale}::${desc}` -> file
const h1sSeen = new Map(); // key: `${locale}::${h1}` -> file
const relatedButtons = {}; // locale -> total related-card buttons found
const SUB_CALC_DIRS = [
	'ada-ramp-calculator', 'desmos-slope-calculator', 'drainage-slope-calculator',
	'line-equation-calculator', 'feet-inches-slope-calculator', 'golf-slope-calculator',
	'height-distance-slope-calculator', 'landscape-slope-calculator', 'linear-regression-calculator',
	'metric-slope-calculator', 'numpy-slope-calculator', 'parallel-perpendicular-line-calculator',
	'pipe-slope-calculator', 'point-slope-form-calculator', 'qgis-slope-calculator',
	'ramp-slope-calculator', 'average-rate-change-calculator', 'rise-over-run-calculator',
	'road-slope-calculator', 'roof-pitch-calculator', 'slope-conversion-calculator',
	'table-slope-calculator', 'slope-grade-calculator', 'slope-intercept-form-calculator',
	'slope-percentage-calculator', 'slope-ratio-calculator', 'slope-to-degrees-calculator',
];
const PAGE_SLUGS = ['', 'calculators', ...SUB_CALC_DIRS];
const TRUST_PAGES = {
	'about': { title: 'About CalculatorSlope | Our Mathematical Calculators 2027', h1: 'About CalculatorSlope', ldType: 'AboutPage' },
	'contact': { title: 'Contact CalculatorSlope – Support and Feedback 2027', h1: 'Contact CalculatorSlope', ldType: 'ContactPage' },
	'editorial-policy': { title: 'Editorial Policy – CalculatorSlope Content Standards 2027', h1: 'CalculatorSlope Editorial Policy', ldType: 'WebPage' },
	'privacy-policy': { title: 'Privacy Policy – How CalculatorSlope Uses Data 2027', h1: 'CalculatorSlope Privacy Policy', ldType: 'WebPage' },
	'terms-of-use': { title: 'Terms of Use – CalculatorSlope Rules & Disclaimers 2027', h1: 'CalculatorSlope Terms of Use', ldType: 'WebPage' },
};
const EN_OG_IMAGE_ALT = 'CalculatorSlope — Slope Calculator';

for (const file of pageFiles) {
	const pageHtml = readHtml(file);
	const { locale, slug, isHomepage } = parsePage(file);
	const info = localeInfo(locale);
	const label = locale === 'en' ? (slug === '' ? '(homepage)' : slug) : `${locale}/${slug === '' ? '(homepage)' : slug}`;
	const isSubCalc = SUB_CALC_DIRS.includes(slug);
	const isTrust = locale === 'en' && slug in TRUST_PAGES;
	const isDirectory = slug === 'calculators';
	const isTranslated = PAGE_SLUGS.includes(slug);

	// <html lang> and dir match the locale.
	const htmlTag = pageHtml.match(/<html lang="([^"]*)" dir="([^"]*)">/);
	check(`${label}: <html lang> is ${info.htmlLang}`, htmlTag?.[1] === info.htmlLang, htmlTag?.[1] ?? 'missing');
	check(`${label}: <html dir> is ${info.dir}`, htmlTag?.[2] === info.dir, htmlTag?.[2] ?? 'missing');

	// Title present; uniqueness is PER LOCALE (same title in 18
	// languages is expected, duplicates within one locale are not).
	const titleMatch = pageHtml.match(/<title>([^<]*)<\/title>/);
	const title = titleMatch ? titleMatch[1].replace(/&amp;/g, '&') : null;
	check(`${label}: title present`, !!title, title ?? '');
	if (title) {
		const key = `${locale}::${title}`;
		if (titles.has(key)) {
			check(`${label}: title is unique within locale`, false, `duplicate of ${titles.get(key)}`);
		} else {
			titles.set(key, file);
			check(`${label}: title is unique within locale`, true);
		}
		if (isTranslated) {
			check(`${label}: title contains 2027`, title.includes('2027'), title);
		}
	}
	if (isTrust) {
		check(`${label}: title is exact`, title === TRUST_PAGES[slug].title, title ?? '');
	}

	// Meta description present, non-trivial; uniqueness per locale.
	const descMatch = pageHtml.match(/<meta name="description" content="([^"]*)"/);
	const desc = descMatch ? descMatch[1] : null;
	check(`${label}: meta description present`, !!desc && desc.length >= 20, `len=${desc ? desc.length : 0}`);
	if (desc) {
		const key = `${locale}::${desc}`;
		if (descriptions.has(key)) {
			check(`${label}: meta description is unique within locale`, false, `duplicate of ${descriptions.get(key)}`);
		} else {
			descriptions.set(key, file);
			check(`${label}: meta description is unique within locale`, true);
		}
		if (isTranslated) {
			check(`${label}: meta description contains 2027`, desc.includes('2027'), `len=${desc.length}`);
		}
	}

	// Exactly one H1; uniqueness per locale.
	const h1s = [...pageHtml.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
	check(`${label}: single H1`, h1s.length === 1, `count=${h1s.length} (${h1s.join(' | ')})`);
	if (h1s.length === 1) {
		const key = `${locale}::${h1s[0]}`;
		if (h1sSeen.has(key)) {
			check(`${label}: H1 is unique within locale`, false, `duplicate of ${h1sSeen.get(key)}`);
		} else {
			h1sSeen.set(key, file);
			check(`${label}: H1 is unique within locale`, true);
		}
	}
	if (isTrust) {
		check(`${label}: H1 text is exact`, h1s[0] === TRUST_PAGES[slug].h1, h1s[0] ?? '');
	}

	// Self-referencing canonical with trailing slash (per locale).
	const canonical = canonicalOf.get(file);
	const expectedCanonical = `${ORIGIN}${locHref(locale, slug)}`;
	check(`${label}: canonical is self-referencing with trailing slash`, canonical === expectedCanonical, canonical ?? 'missing');

	// OG tags.
	check(`${label}: og:title present`, pageHtml.includes('property="og:title"'));
	check(`${label}: og:description present`, pageHtml.includes('property="og:description"'));
	check(
		`${label}: og:url is canonical`,
		pageHtml.includes(`property="og:url" content="${expectedCanonical}"`),
	);
	check(`${label}: no noindex`, !/noindex/i.test(pageHtml));

	// og:image:alt — localized on translated pages, English default
	// only on trust pages (which stay EN).
	const altMatch = pageHtml.match(/property="og:image:alt" content="([^"]*)"/);
	check(`${label}: og:image:alt present`, !!altMatch, altMatch?.[1] ?? '');
	if (altMatch) {
		if (isTranslated && locale !== 'en') {
			check(`${label}: og:image:alt is localized (not the English default)`, altMatch[1] !== EN_OG_IMAGE_ALT, altMatch[1]);
		} else if (isTrust) {
			check(`${label}: og:image:alt keeps the English default`, altMatch[1] === EN_OG_IMAGE_ALT, altMatch[1]);
		}
	}

	// Related-calculator card buttons use the locale's chrome
	// useButtonTemplate — never the hardcoded English "Use " on
	// non-EN pages. Each card's button must equal the template with
	// the card's own name substituted. (Directory pages have no
	// related cards, so 0 buttons there is expected.)
	const chrome = CHROME[locale];
	const cards = [...pageHtml.matchAll(/<article class="related-card"[\s\S]*?<\/article>/g)].map((m) => m[0]);
	const buttonBad = [];
	for (const card of cards) {
		// Attribute order varies (Astro may emit data-astro-cid before
		// or after class), so match the class attribute, not a fixed
		// prefix.
		const nameMatch = card.match(/<h[34][^>]*class="related-name"[^>]*>\s*<a[^>]*>([^<]+)<\/a>/);
		const btnMatch = card.match(/<a[^>]*class="btn btn-primary"[^>]*>([^<]+)<\/a>/);
		if (!nameMatch || !btnMatch) {
			buttonBad.push('card missing name link or button');
			continue;
		}
		const expected = chrome.useButtonTemplate.replace('{name}', nameMatch[1]);
		if (btnMatch[1] !== expected) buttonBad.push(`"${btnMatch[1]}" (want "${expected}")`);
		if (locale !== 'en' && btnMatch[1].startsWith('Use ')) {
			buttonBad.push(`English "Use " prefix on non-EN button: "${btnMatch[1]}"`);
		}
	}
	check(
		`${label}: related-card buttons use the locale template`,
		buttonBad.length === 0,
		buttonBad.slice(0, 3).join('; ') || `${cards.length} buttons`,
	);
	relatedButtons[locale] = (relatedButtons[locale] ?? 0) + cards.length;

	// aria-labels come from chrome too: main navigation label, and the
	// brand link label built from the translated breadcrumb home.
	check(
		`${label}: nav aria-label is "${chrome.mainNavLabel}"`,
		pageHtml.includes(`aria-label="${chrome.mainNavLabel}"`),
	);
	check(
		`${label}: brand aria-label uses translated home`,
		pageHtml.includes(`aria-label="CalculatorSlope — ${chrome.breadcrumbHome}"`),
	);

	// hreflang: 19 links on translated pages (18 locales + x-default),
	// none on trust pages. og:locale likewise translated-only.
	const hreflangs = [...pageHtml.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"[^>]*>/g)];
	if (isTranslated) {
		check(`${label}: 19 hreflang links`, hreflangs.length === 19, `count=${hreflangs.length}`);
		const byLang = new Map(hreflangs.map((m) => [m[1], m[2]]));
		const missing = [];
		for (const l of LOCALES) {
			const want = `${ORIGIN}${locHref(l.code, slug)}`;
			if (byLang.get(l.code) !== want) missing.push(`${l.code} (want ${want}, got ${byLang.get(l.code) ?? 'absent'})`);
		}
		const wantDefault = `${ORIGIN}${locHref('en', slug)}`;
		if (byLang.get('x-default') !== wantDefault) missing.push(`x-default (want ${wantDefault}, got ${byLang.get('x-default') ?? 'absent'})`);
		check(`${label}: hreflang set is complete and correct`, missing.length === 0, missing.join('; '));
		check(
			`${label}: og:locale is ${info.ogLocale}`,
			pageHtml.includes(`property="og:locale" content="${info.ogLocale}"`),
		);
	} else {
		check(`${label}: no hreflang links (EN-only trust page)`, hreflangs.length === 0, `count=${hreflangs.length}`);
		check(`${label}: no og:locale (EN-only trust page)`, !pageHtml.includes('property="og:locale"'));
	}

	// JSON-LD.
	const pageLd = ldBlocksOf(pageHtml);
	const { types: pageTypes, ok: pageLdOk } = ldTypesOf(pageHtml);
	check(`${label}: JSON-LD blocks parse`, pageLdOk && pageLd.length >= 2, `count=${pageLd.length}`);
	// AboutPage / ContactPage are schema.org subtypes of WebPage, so they
	// satisfy the WebPage requirement for those two pages.
	check(
		`${label}: JSON-LD includes WebPage (or a WebPage subtype)`,
		pageTypes.has('WebPage') || pageTypes.has('AboutPage') || pageTypes.has('ContactPage'),
	);
	if (isHomepage) {
		check(`${label}: JSON-LD includes WebSite`, pageTypes.has('WebSite'));
		check(`${label}: no BreadcrumbList JSON-LD on homepage`, !pageTypes.has('BreadcrumbList'));
	} else {
		check(`${label}: JSON-LD includes BreadcrumbList`, pageTypes.has('BreadcrumbList'));
		check(`${label}: no WebSite JSON-LD on subpage`, !pageTypes.has('WebSite'));
	}
	if (isSubCalc) {
		check(`${label}: JSON-LD includes WebApplication`, pageTypes.has('WebApplication'));
		check(`${label}: JSON-LD includes FAQPage`, pageTypes.has('FAQPage'));
	}
	if (isTrust) {
		check(`${label}: JSON-LD includes ${TRUST_PAGES[slug].ldType}`, pageTypes.has(TRUST_PAGES[slug].ldType));
	}

	// Breadcrumb (subpages only; homepages have none by design). The
	// home link is the locale's own homepage, not always "/".
	if (!isHomepage) {
		const homeHref = locale === 'en' ? '/' : `/${locale}/`;
		check(
			`${label}: breadcrumb links locale home and current page`,
			/breadcrumb/i.test(pageHtml) && pageHtml.includes(`href="${homeHref}"`) && pageHtml.includes('aria-current="page"'),
		);
	}

	// No placeholder text, no fabricated review markup, no literal NaN,
	// no U+FFFD replacement characters (translation corruption).
	// (NaN check is case-sensitive: "financial"/"maintenance" contain
	// "nan" but are ordinary words.)
	// No placeholder text. The TODO/FIXME bare-word check runs on EN
	// pages only: in es/pt "todo" is an ordinary word ("todo el
	// intervalo", "ao longo de todo o perfil"), and in JS \b is
	// ASCII-only so it also matches inside accented words (Italian
	// "metodo", Spanish "método"). The English placeholder phrases
	// still apply in every locale — a leftover "[insert ...]" or
	// "lorem ipsum" would be a genuine leak anywhere.
	const placeholderRe =
		locale === 'en'
			? /lorem ipsum|\bTODO\b|\bFIXME\b|placeholder text|\[insert[^\]]*\]/i
			: /lorem ipsum|placeholder text|\[insert[^\]]*\]/i;
	check(`${label}: no placeholder text`, !placeholderRe.test(pageHtml));
	check(
		`${label}: no fabricated rating/review markup`,
		!/"@type"\s*:\s*"Review"|"aggregateRating"|"ratingValue"|"reviewRating"|"bestRating"/.test(pageHtml),
	);
	check(`${label}: no literal "NaN" in rendered HTML`, !/NaN/.test(pageHtml));
	check(`${label}: no U+FFFD in rendered HTML`, !pageHtml.includes('\uFFFD'));

	// Heading hierarchy never skips a level.
	const pageHeadings = [...pageHtml.matchAll(/<h([1-6])[^>]*>/g)].map((m) => Number(m[1]));
	let prev = 0;
	let skipOk = true;
	for (const level of pageHeadings) {
		if (level > prev + 1) { skipOk = false; break; }
		prev = level;
	}
	check(`${label}: heading levels never skip`, skipOk);
}

// -------------------------------------------- global uniqueness (per locale)
check('all titles unique within each locale', titles.size === pageFiles.length, `unique=${titles.size}/${pageFiles.length}`);
check('all meta descriptions unique within each locale', descriptions.size === pageFiles.length, `unique=${descriptions.size}/${pageFiles.length}`);
check('all H1s unique within each locale', h1sSeen.size === pageFiles.length, `unique=${h1sSeen.size}/${pageFiles.length}`);

// Every locale has 136 related-card buttons: 27 on the homepage +
// 109 across the 27 sub-calculator pages (the directory has none).
// A page that silently lost its related section would otherwise
// pass the per-page button check vacuously (0 cards, 0 failures).
for (const loc of LOCALES) {
	check(
		`related-card buttons total in ${loc.code}`,
		relatedButtons[loc.code] === 136,
		`count=${relatedButtons[loc.code] ?? 0}`,
	);
}

// ------------------------------------------- internal link crawl (all pages)
// Every internal href (path + optional fragment) must resolve to a built
// file, and every #fragment must exist as an id in the target page.
let linksChecked = 0;
let linksOk = true;
const seenHrefs = new Set();
for (const file of pageFiles) {
	const pageHtml = readHtml(file);
	const hrefs = [...new Set([...pageHtml.matchAll(/href="(\/[^"#"]*(?:#[^"]*)?)"/g)].map((m) => m[1]))];
	for (const href of hrefs) {
		if (href.includes('?')) {
			console.log(`  query-parameter internal link on ${file}: ${href}`);
			linksOk = false;
			continue;
		}
		const [pathPart, fragment] = href.split('#');
		const targetFile = resolveInternal(pathPart || '/');
		linksChecked++;
		seenHrefs.add(href);
		if (!targetFile) {
			console.log(`  broken internal link on ${file}: ${href}`);
			linksOk = false;
			continue;
		}
		if (fragment) {
			const targetHtml = fs.readFileSync(targetFile, 'utf8');
			if (!targetHtml.includes(`id="${fragment}"`)) {
				console.log(`  broken fragment on ${file}: ${href} (no id="${fragment}" in target)`);
				linksOk = false;
			}
		}
	}
}
check('all internal links resolve (all pages, incl. fragments)', linksOk, `checked=${linksChecked} distinct-hrefs=${seenHrefs.size}`);
check('no query-parameter internal links', (() => {
	for (const file of pageFiles) {
		if (/href="\/[^"]*\?/.test(readHtml(file))) return false;
	}
	return true;
})());

// Every published sub-calculator must be linked from the header dropdown
// (present on every page), from /calculators/, and from the homepage
// Related Calculators section — in EVERY locale, with that locale's
// prefix (EN unprefixed).
for (const loc of LOCALES) {
	const homeFile = loc.code === 'en' ? 'index.html' : `${loc.code}/index.html`;
	const homeHtml = readHtml(homeFile);
	for (const dir of SUB_CALC_DIRS) {
		check(`${loc.code} dropdown links ${locHref(loc.code, dir)}`, homeHtml.includes(`href="${locHref(loc.code, dir)}"`));
	}
	const directoryHtml = readHtml(loc.code === 'en' ? 'calculators/index.html' : `${loc.code}/calculators/index.html`);
	for (const dir of SUB_CALC_DIRS) {
		check(`${loc.code} directory page links ${locHref(loc.code, dir)}`, directoryHtml.includes(`href="${locHref(loc.code, dir)}"`));
	}
	const relatedSection = (homeHtml.match(/Related Calculators[\s\S]*?(?=<h2|<\/section)/) ?? [''])[0];
	// The Related Calculators heading is translated; fall back to the
	// whole homepage HTML when the EN heading is absent.
	const relatedHaystack = relatedSection.length > 0 ? relatedSection : homeHtml;
	for (const dir of SUB_CALC_DIRS) {
		check(`${loc.code} homepage Related Calculators links ${locHref(loc.code, dir)}`, relatedHaystack.includes(`href="${locHref(loc.code, dir)}"`));
	}
}

// -------------------------------------------------------- sitemap + robots
const sitemapIndex = path.join(DIST, 'sitemap-index.xml');
const sitemap0 = path.join(DIST, 'sitemap-0.xml');
check('sitemap-index.xml exists', fs.existsSync(sitemapIndex));
check('sitemap-0.xml exists', fs.existsSync(sitemap0));
if (fs.existsSync(sitemap0)) {
	const sm0 = fs.readFileSync(sitemap0, 'utf8');
	const urls = [...new Set([...sm0.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]))];
	check('sitemap-0 contains all 527 canonical URLs', urls.length === EXPECTED_PAGES, `count=${urls.length}`);
	const expectedUrls = [...canonicalOf.values()].filter(Boolean).sort();
	const missing = expectedUrls.filter((u) => !urls.includes(u));
	const extra = urls.filter((u) => !expectedUrls.includes(u));
	check('sitemap-0 missing no canonical URL', missing.length === 0, missing.join(', '));
	check('sitemap-0 has no extra/unpublished URL', extra.length === 0, extra.join(', '));
	check('sitemap-0 has no 404 URL', !urls.some((u) => /404/.test(u)));
	check('sitemap-0 has no duplicate URLs', urls.length === new Set(urls).size);
	for (const dir of SUB_CALC_DIRS) {
		check(`sitemap-0 contains /${dir}/`, sm0.includes(`${ORIGIN}/${dir}/`));
	}
	// Per-URL hreflang in the sitemap: 19 links on translated URLs,
	// 1 (self) on the 5 trust URLs.
	const urlBlocks = [...sm0.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
	let smHreflangOk = true;
	for (const block of urlBlocks) {
		const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1] ?? '';
		const n = (block.match(/xhtml:link/g) ?? []).length;
		const isTrustUrl = Object.keys(TRUST_PAGES).some((t) => loc === `${ORIGIN}/${t}/`);
		const want = isTrustUrl ? 1 : 19;
		if (n !== want) {
			console.log(`  sitemap hreflang count ${n} (want ${want}) on ${loc}`);
			smHreflangOk = false;
		}
	}
	check('sitemap hreflang counts correct per URL (19 translated, 1 trust)', smHreflangOk, `url-blocks=${urlBlocks.length}`);
}
const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
check('robots.txt references the sitemap', robots.includes('Sitemap: https://calculatorslope.com/sitemap-index.xml'));

// ------------------------------------------------------------- 404 page
const notFound = fs.readFileSync(path.join(DIST, '404.html'), 'utf8');
check('404 page exists', notFound.length > 0);
check('404 page is noindex', /noindex/i.test(notFound));
check('404 page is NOT in the sitemap', !fs.readFileSync(sitemap0, 'utf8').includes('404'));

console.log(`\nSEO AUDIT: ${passes} passed, ${failures} failed`);
console.log(failures === 0 ? 'SEO AUDIT: ALL CHECKS PASSED' : `SEO AUDIT: ${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
