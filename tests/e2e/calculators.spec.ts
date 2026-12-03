/**
 * calculators.spec.ts — directory page behavior.
 * Page loads, every grouped entry is listed, and every link on the page
 * resolves to a 200. No horizontal overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/calculators/');
	await expect(page.locator('h1')).toHaveText('All Slope Calculators');
});

test('all six groups are listed', async ({ page }) => {
	for (const heading of [
		'Core Math',
		'Conversions',
		'Construction & Building',
		'Accessibility',
		'Measurement & Units',
		'Data & Specialized',
	]) {
		await expect(
			page.getByRole('heading', { name: heading, exact: true }),
		).toBeVisible();
	}
});

test('every link on the page resolves to a 200', async ({ page }) => {
	const hrefs = await page.$$eval('.directory-list a', (links) =>
		links.map((a) => a.getAttribute('href') as string),
	);
	expect(hrefs.length).toBeGreaterThan(30);
	const unique = [...new Set(hrefs)];
	for (const href of unique) {
		const response = await page.request.get(href);
		expect(response.status(), `link ${href} should resolve`).toBe(200);
	}
});

test('data and specialized entries link to the five new pages', async ({
	page,
}) => {
	for (const href of [
		'/linear-regression-calculator/',
		'/numpy-slope-calculator/',
		'/qgis-slope-calculator/',
		'/desmos-slope-calculator/',
		'/golf-slope-calculator/',
	]) {
		await expect(page.locator(`.directory-list a[href="${href}"]`)).toBeVisible();
	}
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
