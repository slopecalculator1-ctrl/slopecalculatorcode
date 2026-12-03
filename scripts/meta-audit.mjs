// meta-audit.mjs — dist-level on-page + technical SEO audit for CalculatorSlope.
// Reads every built HTML file under dist/ and checks, per page:
// title/meta presence + per-locale uniqueness, canonical self-reference,
// OG completeness, Twitter completeness, robots meta, hreflang clusters,
// JSON-LD validity + expected types, trailing-slash consistency,
// zero references to retired slugs, and 2027 in titles/metas.
// Also verifies the XML sitemap agrees with the built pages.
// Usage: node scripts/meta-audit.mjs  (exit 0 = all checks pass)
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const ORIGIN = 'https://calculatorslope.com';
const LOCALES = ['en', 'hi', 'es', 'ru', 'fr', 'de', 'it', 'pt', 'bn', 'ja', 'ko', 'ms', 'pl', 'id', 'ar', 'bg', 'tr', 'sv'];
const OLD_SLUGS = [
	'equation-of-a-line-calculator',
	'slope-from-table-calculator',
	'rate-of-change-calculator',
];
const TRUST_SLUGS = ['about', 'contact', 'editorial-policy', 'privacy-policy', 'terms-of-use'];

let passed = 0;
let failed = 0;
const failures = [];
function check(ok, label) {
	if (ok) passed++;
	else {
		failed++;
		failures.push(label);
	}
}

function decodeEntities(s) {
	return s
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&#x2F;/g, '/');
}

function collectHtml(dir, out = []) {
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) collectHtml(p, out);
		else if (e.name.endsWith('.html')) out.push(p);
	}
	return out;
}

function urlFromFile(file) {
	const rel = path.relative(DIST, file).replace(/\\/g, '/');
	if (rel === '404.html') return `${ORIGIN}/404/`;
	const noIndex = rel.replace(/\/index\.html$/, '/').replace(/^index\.html$/, '/');
	return `${ORIGIN}/${noIndex.replace(/^\//, '')}`;
}

function localeOf(url) {
	const seg = new URL(url).pathname.split('/').filter(Boolean)[0];
	return seg && LOCALES.includes(seg) && seg !== 'en' ? seg : 'en';
}

function slugOf(url) {
	const segs = new URL(url).pathname.split('/').filter(Boolean);
	if (segs.length === 0) return '(home)';
	const first = segs[0];
	return LOCALES.includes(first) ? segs[1] || '(home)' : first;
}

function attr(tag, name) {
	const m = tag.match(new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i'));
	return m ? m[1] : null;
}

const files = collectHtml(DIST);
check(files.length === 528, `dist has 528 HTML files (got ${files.length})`);

const pages = [];
for (const file of files) {
	const html = fs.readFileSync(file, 'utf8');
	const url = urlFromFile(file);
	const is404 = url === `${ORIGIN}/404/`;
	const locale = localeOf(url);
	const slug = slugOf(url);
	const isTrust = locale === 'en' && TRUST_SLUGS.includes(slug);
	const isHome = slug === '(home)';
	const isDirectory = slug === 'calculators';

	const titleM = html.match(/<title>([^<]*)<\/title>/i);
	const title = titleM ? decodeEntities(titleM[1]).trim() : '';
	const metaM = html.match(/<meta[^>]*name="description"[^>]*>/i);
	const meta = metaM ? decodeEntities(attr(metaM[0], 'content') || '').trim() : '';
	const canonM = html.match(/<link[^>]*rel="canonical"[^>]*>/i);
	const canonical = canonM ? attr(canonM[0], 'href') : '';
	const robotsM = html.match(/<meta[^>]*name="robots"[^>]*>/i);
	const robots = robotsM ? attr(robotsM[0], 'content') : '';

	const og = {};
	for (const m of html.matchAll(/<meta[^>]*property="(og:[^"]+)"[^>]*>/gi)) {
		og[m[1]] = decodeEntities(attr(m[0], 'content') || '');
	}
	const ogAlts = [...html.matchAll(/<meta[^>]*property="og:locale:alternate"[^>]*>/gi)].map(
		(m) => attr(m[0], 'content'),
	);
	const tw = {};
	for (const m of html.matchAll(/<meta[^>]*name="(twitter:[^"]+)"[^>]*>/gi)) {
		tw[m[1]] = decodeEntities(attr(m[0], 'content') || '');
	}
	const hreflangs = [...html.matchAll(/<link[^>]*rel="alternate"[^>]*>/gi)].map((m) => ({
		lang: attr(m[0], 'hreflang'),
		href: attr(m[0], 'href'),
	}));

	const jsonLdTypes = [];
	let jsonLdOk = true;
	for (const m of html.matchAll(
		/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi,
	)) {
		try {
			const data = JSON.parse(m[1]);
			const collect = (o) => {
				if (!o || typeof o !== 'object') return;
				if (Array.isArray(o)) return o.forEach(collect);
				if (o['@type']) jsonLdTypes.push(o['@type']);
				if (Array.isArray(o['@graph'])) o['@graph'].forEach(collect);
			};
			collect(data);
		} catch {
			jsonLdOk = false;
		}
	}

	const hrefs = [...html.matchAll(/href="([^"]*)"/gi)].map((m) => m[1]);
	const internalPageHrefs = hrefs.filter(
		(h) => h.startsWith('/') && !h.startsWith('//') && !/\.[a-z0-9]{2,4}($|[?#])/.test(h),
	);

	pages.push({
		file,
		url,
		locale,
		slug,
		is404,
		isTrust,
		isHome,
		isDirectory,
		title,
		meta,
		canonical,
		robots,
		og,
		ogAlts,
		tw,
		hreflangs,
		jsonLdTypes,
		jsonLdOk,
		internalPageHrefs,
	});
}

const indexable = pages.filter((p) => !p.is404);
check(indexable.length === 527, `527 indexable pages (got ${indexable.length})`);

// ---- per-page checks ----
for (const p of indexable) {
	const tag = `${p.locale} ${p.url}`;
	check(p.title.length > 0, `${tag}: title present`);
	check(p.meta.length > 0, `${tag}: meta description present`);
	check(p.canonical === p.url, `${tag}: canonical self-referencing (got ${p.canonical})`);
	check(p.robots === 'index, follow', `${tag}: robots index,follow (got ${p.robots})`);
	check(p.og['og:type'] === 'website', `${tag}: og:type website`);
	check(p.og['og:title'] === p.title, `${tag}: og:title == title`);
	check(p.og['og:description'] === p.meta, `${tag}: og:description == meta`);
	check(p.og['og:url'] === p.url, `${tag}: og:url == page URL`);
	check(p.og['og:site_name'] === 'CalculatorSlope', `${tag}: og:site_name`);
	check(!!p.og['og:image'], `${tag}: og:image present`);
	check(!!p.og['og:image:alt'], `${tag}: og:image:alt present`);
	check(p.og['og:image:width'] === '1200', `${tag}: og:image:width 1200`);
	check(p.og['og:image:height'] === '630', `${tag}: og:image:height 630`);
	check(p.tw['twitter:card'] === 'summary_large_image', `${tag}: twitter:card summary_large_image`);
	check(p.tw['twitter:title'] === p.title, `${tag}: twitter:title == title`);
	check(p.tw['twitter:description'] === p.meta, `${tag}: twitter:description == meta`);
	check(!!p.tw['twitter:image'], `${tag}: twitter:image present`);
	check(p.tw['twitter:image'] === p.og['og:image'], `${tag}: twitter:image == og:image`);
	check(p.jsonLdOk, `${tag}: JSON-LD parses`);
	check(p.jsonLdTypes.length > 0, `${tag}: JSON-LD present`);
	check(p.title.includes('2027'), `${tag}: title contains 2027`);
	check(p.meta.includes('2027'), `${tag}: meta contains 2027`);

	// hreflang
	if (p.isTrust) {
		check(p.hreflangs.length === 0, `${tag}: trust page has no hreflang (got ${p.hreflangs.length})`);
		check(!p.og['og:locale'], `${tag}: trust page has no og:locale`);
	} else {
		const langs = p.hreflangs.map((h) => h.lang);
		check(p.hreflangs.length === 19, `${tag}: 19 hreflang links (got ${p.hreflangs.length})`);
		check(
			LOCALES.every((l) => langs.includes(l)) && langs.includes('x-default'),
			`${tag}: hreflang set complete (18 + x-default)`,
		);
		const self = p.hreflangs.find((h) => h.lang === p.locale);
		check(!!self && self.href === p.url, `${tag}: hreflang self link`);
		const xd = p.hreflangs.find((h) => h.lang === 'x-default');
		const enUrl = p.locale === 'en' ? p.url : p.url.replace(`/${p.locale}/`, '/');
		check(!!xd && xd.href === enUrl, `${tag}: x-default == EN URL`);
		check(!!p.og['og:locale'], `${tag}: og:locale present`);
		check(p.ogAlts.length === 17, `${tag}: 17 og:locale:alternate (got ${p.ogAlts.length})`);
	}

	// JSON-LD expected types
	const t = p.jsonLdTypes;
	if (p.isHome) {
		for (const need of ['WebSite', 'WebPage', 'WebApplication', 'FAQPage', 'HowTo'])
			check(t.includes(need), `${tag}: JSON-LD has ${need}`);
		check(!t.includes('BreadcrumbList'), `${tag}: homepage has no BreadcrumbList`);
	} else if (p.isDirectory) {
		check(t.includes('WebPage'), `${tag}: JSON-LD has WebPage`);
		check(t.includes('BreadcrumbList'), `${tag}: directory has BreadcrumbList`);
	} else if (p.isTrust) {
		check(
			t.includes('WebPage') || t.includes('AboutPage') || t.includes('ContactPage'),
			`${tag}: JSON-LD has WebPage/AboutPage/ContactPage`,
		);
		check(t.includes('BreadcrumbList'), `${tag}: trust page has BreadcrumbList`);
	} else {
		for (const need of ['WebPage', 'WebApplication', 'FAQPage', 'HowTo', 'BreadcrumbList'])
			check(t.includes(need), `${tag}: JSON-LD has ${need}`);
	}

	// trailing slash + old slugs in internal links
	// (fragment-only hrefs like /#types-of-slope are same-page anchors, not pages)
	for (const h of p.internalPageHrefs) {
		if (h.includes('#')) continue;
		check(h.endsWith('/'), `${tag}: internal href ends with / (${h})`);
	}
	const allText = p.canonical + ' ' + p.internalPageHrefs.join(' ');
	for (const s of OLD_SLUGS) {
		check(!allText.includes(s), `${tag}: no retired slug ${s} in links`);
	}
	check(!p.title.includes('equation-of-a-line') && !p.meta.includes('equation-of-a-line'), `${tag}: no old slug in title/meta`);
}

// ---- 404 ----
const p404 = pages.find((p) => p.is404);
if (p404) {
	check(p404.robots === 'noindex, nofollow', `404: robots noindex,nofollow (got ${p404.robots})`);
	check(p404.hreflangs.length === 0, '404: no hreflang');
	check(p404.jsonLdTypes.length === 0, '404: no JSON-LD');
} else {
	check(false, '404 page exists in dist');
}

// ---- per-locale uniqueness + lengths ----
const lengthTable = [];
for (const loc of LOCALES) {
	const set = indexable.filter((p) => p.locale === loc);
	const titles = set.map((p) => p.title);
	const metas = set.map((p) => p.meta);
	check(new Set(titles).size === titles.length, `${loc}: titles unique (${titles.length})`);
	check(new Set(metas).size === metas.length, `${loc}: metas unique (${metas.length})`);
	const tLen = titles.map((t) => [...t].length);
	const mLen = metas.map((m) => [...m].length);
	lengthTable.push({
		locale: loc,
		pages: set.length,
		tIn: tLen.filter((n) => n >= 50 && n <= 60).length,
		mIn: mLen.filter((n) => n >= 150 && n <= 155).length,
		tMin: Math.min(...tLen),
		tMax: Math.max(...tLen),
		mMin: Math.min(...mLen),
		mMax: Math.max(...mLen),
	});
}

// ---- sitemap agreement ----
const sitemap = fs.readFileSync(path.join(DIST, 'sitemap-0.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const builtUrls = new Set(indexable.map((p) => p.url));
check(sitemapUrls.length === 527, `sitemap-0.xml has 527 URLs (got ${sitemapUrls.length})`);
check(new Set(sitemapUrls).size === sitemapUrls.length, 'sitemap URLs unique');
for (const u of sitemapUrls) check(builtUrls.has(u), `sitemap URL has a built page: ${u}`);
for (const u of builtUrls) check(sitemapUrls.includes(u), `built page is in sitemap: ${u}`);
const sitemapIndex = fs.readFileSync(path.join(DIST, 'sitemap-index.xml'), 'utf8');
check(sitemapIndex.includes('sitemap-0.xml'), 'sitemap-index references sitemap-0.xml');

// ---- new text files (when present) ----
for (const f of ['sitemap.txt', 'llms.txt', 'robots.txt']) {
	const fp = path.join(DIST, f);
	check(fs.existsSync(fp), `dist/${f} exists`);
}
if (fs.existsSync(path.join(DIST, 'sitemap.txt'))) {
	const lines = fs
		.readFileSync(path.join(DIST, 'sitemap.txt'), 'utf8')
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean);
	check(lines.length === 527, `sitemap.txt has 527 lines (got ${lines.length})`);
	check(new Set(lines).size === lines.length, 'sitemap.txt lines unique');
	for (const l of lines) check(builtUrls.has(l), `sitemap.txt line is a built page: ${l}`);
	for (const u of builtUrls) check(lines.includes(u), `built page is in sitemap.txt: ${u}`);
}
if (fs.existsSync(path.join(DIST, 'robots.txt'))) {
	const r = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
	check(r.includes('Sitemap: https://calculatorslope.com/sitemap-index.xml'), 'robots.txt lists sitemap-index.xml');
	check(r.includes('Sitemap: https://calculatorslope.com/sitemap.txt'), 'robots.txt lists sitemap.txt');
}
if (fs.existsSync(path.join(DIST, 'llms.txt'))) {
	const l = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8');
	check(l.startsWith('# CalculatorSlope'), 'llms.txt starts with H1 site name');
	// every EN URL must be linked in llms.txt
	const enUrls = indexable.filter((p) => p.locale === 'en').map((p) => p.url);
	for (const u of enUrls) check(l.includes(u), `llms.txt links EN URL: ${u}`);
}

console.log('\nPer-locale title/meta lengths (characters, EN bands 50–60 / 150–155):');
console.log('locale pages titles-in-range metas-in-range title-min/max meta-min/max');
for (const r of lengthTable) {
	console.log(
		`${r.locale.padEnd(6)} ${String(r.pages).padStart(5)} ${String(r.tIn).padStart(14)} ${String(r.mIn).padStart(15)} ${String(r.tMin).padStart(5)}/${String(r.tMax).padEnd(4)} ${String(r.mMin).padStart(5)}/${r.mMax}`,
	);
}
console.log(`\nMETA AUDIT: ${passed} passed, ${failed} failed`);
if (failures.length) {
	console.log('\nFailures (first 60):');
	for (const f of failures.slice(0, 60)) console.log(' - ' + f);
	if (failures.length > 60) console.log(` ... and ${failures.length - 60} more`);
	process.exit(1);
}
