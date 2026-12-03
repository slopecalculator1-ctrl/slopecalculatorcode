/**
 * locale-smoke.spec.ts — Phase 4 translation smoke coverage.
 * Every locale's homepage + one calculator (slope-percentage) must load
 * with no console errors and render its own translated H1 (read from
 * the source page JSONs, so a regression to English text fails here).
 * Arabic additionally asserts dir="rtl" and lang="ar-SA". Trust pages
 * stay English by design and are covered by trust-pages.spec.ts.
 */
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const LOCALES = [
	{ code: 'en', htmlLang: 'en-US', dir: 'ltr' },
	{ code: 'hi', htmlLang: 'hi-IN', dir: 'ltr' },
	{ code: 'es', htmlLang: 'es-ES', dir: 'ltr' },
	{ code: 'ru', htmlLang: 'ru-RU', dir: 'ltr' },
	{ code: 'fr', htmlLang: 'fr-FR', dir: 'ltr' },
	{ code: 'de', htmlLang: 'de-DE', dir: 'ltr' },
	{ code: 'it', htmlLang: 'it-IT', dir: 'ltr' },
	{ code: 'pt', htmlLang: 'pt-BR', dir: 'ltr' },
	{ code: 'bn', htmlLang: 'bn-IN', dir: 'ltr' },
	{ code: 'ja', htmlLang: 'ja-JP', dir: 'ltr' },
	{ code: 'ko', htmlLang: 'ko-KR', dir: 'ltr' },
	{ code: 'ms', htmlLang: 'ms-MY', dir: 'ltr' },
	{ code: 'pl', htmlLang: 'pl-PL', dir: 'ltr' },
	{ code: 'id', htmlLang: 'id-ID', dir: 'ltr' },
	{ code: 'ar', htmlLang: 'ar-SA', dir: 'rtl' },
	{ code: 'bg', htmlLang: 'bg-BG', dir: 'ltr' },
	{ code: 'tr', htmlLang: 'tr-TR', dir: 'ltr' },
	{ code: 'sv', htmlLang: 'sv-SE', dir: 'ltr' },
];

function readJson(rel: string): { h1: string; title: string } {
	return JSON.parse(
		fs.readFileSync(path.resolve('src/i18n/pages', rel), 'utf8'),
	) as { h1: string; title: string };
}

for (const loc of LOCALES) {
	const prefix = loc.code === 'en' ? '' : `/${loc.code}`;
	const home = readJson(`home/${loc.code}.json`);
	const pct = readJson(`slope-percentage-calculator/${loc.code}.json`);

	test(`${loc.code} homepage loads with translated H1 and no console errors`, async ({
		page,
	}) => {
		const errors: string[] = [];
		page.on('console', (msg) => {
			if (msg.type() === 'error') errors.push(msg.text());
		});
		page.on('pageerror', (err) => errors.push(String(err)));
		await page.goto(`${prefix}/`);
		await expect(page.locator('h1')).toHaveText(home.h1);
		await expect(page.locator('html')).toHaveAttribute('lang', loc.htmlLang);
		await expect(page.locator('html')).toHaveAttribute('dir', loc.dir);
		await expect(page.locator('#primary-slope')).toBeVisible();
		expect(errors).toEqual([]);
	});

	test(`${loc.code} slope-percentage calculator loads with translated H1 and no console errors`, async ({
		page,
	}) => {
		const errors: string[] = [];
		page.on('console', (msg) => {
			if (msg.type() === 'error') errors.push(msg.text());
		});
		page.on('pageerror', (err) => errors.push(String(err)));
		await page.goto(`${prefix}/slope-percentage-calculator/`);
		await expect(page.locator('h1')).toHaveText(pct.h1);
		await expect(page.locator('#primary-result')).toBeVisible();
		// The worked example (rise 5, run 20) is locale-independent math.
		await expect(page.locator('#primary-result')).toHaveText('25%');
		expect(errors).toEqual([]);
	});
}

test('ar homepage renders RTL (dir=rtl, lang=ar-SA)', async ({ page }) => {
	await page.goto('/ar/');
	await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
	await expect(page.locator('html')).toHaveAttribute('lang', 'ar-SA');
	await expect(page.locator('h1')).toHaveText(readJson('home/ar.json').h1);
});
