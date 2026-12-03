/**
 * trust-pages.spec.ts — Phase 5 trust/legal pages: HTTP 200, no horizontal
 * overflow at mobile width, rendered screenshots at desktop + mobile.
 * Also re-captures the desktop homepage to show the new header/footer.
 */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SHOTS = path.join(
	path.dirname(fileURLToPath(import.meta.url)),
	'screenshots',
);
fs.mkdirSync(SHOTS, { recursive: true });

const PAGES = [
	{ slug: 'about', file: 'trust-about' },
	{ slug: 'contact', file: 'trust-contact' },
	{ slug: 'editorial-policy', file: 'trust-editorial-policy' },
	{ slug: 'privacy-policy', file: 'trust-privacy-policy' },
	{ slug: 'terms-of-use', file: 'trust-terms-of-use' },
];

for (const p of PAGES) {
	test(`trust page /${p.slug}/ returns 200 and renders`, async ({ page }) => {
		const res = await page.goto(`/${p.slug}/`);
		expect(res?.status(), `/${p.slug}/ should return 200`).toBe(200);
		await expect(page.locator('h1')).toBeVisible();
		// Breadcrumb present with a Home link.
		await expect(page.locator('nav[aria-label="Breadcrumb"] a[href="/"]')).toBeVisible();
	});

	test(`trust page /${p.slug}/ desktop screenshot 1440x900`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(`/${p.slug}/`);
		await page.screenshot({ path: path.join(SHOTS, `${p.file}-1440x900.png`) });
	});

	test(`trust page /${p.slug}/ mobile 390x844: no horizontal overflow`, async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(`/${p.slug}/`);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow, `/${p.slug}/ overflow at 390px`).toBeLessThanOrEqual(1);
		await page.screenshot({ path: path.join(SHOTS, `${p.file}-390x844.png`) });
	});
}

test('homepage desktop screenshot with new header/footer', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/');
	// Header now has About + Contact Us links; footer has the new columns.
	await expect(page.locator('.main-nav a[href="/about/"]')).toBeVisible();
	await expect(page.locator('.main-nav a[href="/contact/"]')).toBeVisible();
	await expect(page.locator('.site-footer a[href="/privacy-policy/"]')).toBeVisible();
	await expect(page.locator('.site-footer a[href="/terms-of-use/"]')).toBeVisible();
	await expect(page.locator('.site-footer a[href="/editorial-policy/"]')).toBeVisible();
	await page.screenshot({ path: path.join(SHOTS, 'homepage-1440x900.png') });
});

test('nonexistent path returns 404', async ({ page }) => {
	const res = await page.goto('/does-not-exist/');
	expect(res?.status()).toBe(404);
});
