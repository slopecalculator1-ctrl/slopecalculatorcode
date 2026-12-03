/**
 * lighthouse.mjs — runs Lighthouse (desktop + mobile) against the local
 * preview server and writes JSON + a human-readable summary.
 * Usage: node scripts/lighthouse.mjs [outDir]
 * The preview server must already be running on http://localhost:4321
 * (start it with `npm run preview -- --port 4321 --host 127.0.0.1`).
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const outDir = path.resolve(process.argv[2] ?? 'tests/e2e/lighthouse');
fs.mkdirSync(outDir, { recursive: true });
const URL = 'http://localhost:4321/';

// No system Chrome on this VM — use the Chromium binary Playwright
// installed (~/.cache/ms-playwright), or CHROME_PATH if set.
function findChrome() {
	if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
	const base = path.join(os.homedir(), '.cache', 'ms-playwright');
	if (!fs.existsSync(base)) return undefined;
	for (const dir of fs.readdirSync(base)) {
		if (!dir.startsWith('chromium-')) continue;
		const candidate = path.join(base, dir, 'chrome-linux64', 'chrome');
		if (fs.existsSync(candidate)) return candidate;
		const shell = path.join(base, dir, 'chrome-linux', 'headless_shell');
		if (fs.existsSync(shell)) return shell;
	}
	return undefined;
}
const chromePath = findChrome();
if (!chromePath) {
	console.error('No Chromium binary found. Run `npx playwright install chromium` first.');
	process.exit(1);
}

async function runOnce(formFactor, label) {
	const chrome = await chromeLauncher.launch({
		chromePath,
		chromeFlags: ['--headless', '--no-sandbox', '--disable-gpu'],
	});
	try {
		const result = await lighthouse(URL, {
			port: chrome.port,
			output: 'json',
			onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
			formFactor,
			screenEmulation:
				formFactor === 'mobile'
					? { mobile: true, width: 390, height: 844, deviceScaleFactor: 2 }
					: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1 },
			throttlingMethod: 'simulate',
		});
		const lhr = result.lhr;
		const jsonPath = path.join(outDir, `lighthouse-${label}.json`);
		fs.writeFileSync(jsonPath, result.report);
		const cats = lhr.categories;
		const summary = {
			formFactor,
			url: URL,
			scores: {
				performance: Math.round((cats.performance?.score ?? 0) * 100),
				accessibility: Math.round((cats.accessibility?.score ?? 0) * 100),
				'best-practices': Math.round((cats['best-practices']?.score ?? 0) * 100),
				seo: Math.round((cats.seo?.score ?? 0) * 100),
			},
			metrics: {
				lcp_ms: Math.round(lhr.audits['largest-contentful-paint']?.numericValue ?? -1),
				cls: lhr.audits['cumulative-layout-shift']?.numericValue ?? -1,
				inp_ms: Math.round(lhr.audits['interaction-to-next-paint']?.numericValue ?? -1),
				tbt_ms: Math.round(lhr.audits['total-blocking-time']?.numericValue ?? -1),
				speed_index_ms: Math.round(lhr.audits['speed-index']?.numericValue ?? -1),
			},
		};
		const summaryPath = path.join(outDir, `lighthouse-${label}.summary.json`);
		fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
		console.log(`${label}:`, JSON.stringify(summary, null, 2));
		return summary;
	} finally {
		await chrome.kill();
	}
}

const desktop = await runOnce('desktop', 'desktop');
const mobile = await runOnce('mobile', 'mobile');
console.log('\nDone. Reports in', outDir);
console.log(
	`Desktop P/A/BP/SEO: ${desktop.scores.performance}/${desktop.scores.accessibility}/${desktop.scores['best-practices']}/${desktop.scores.seo}`,
);
console.log(
	`Mobile  P/A/BP/SEO: ${mobile.scores.performance}/${mobile.scores.accessibility}/${mobile.scores['best-practices']}/${mobile.scores.seo}`,
);
