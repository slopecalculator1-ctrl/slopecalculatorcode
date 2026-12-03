/**
 * qgis-slope-calculator.spec.ts — QGIS Slope page behavior.
 * Page loads, all three modes compute, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/qgis-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the two-point example with 26% grade', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('26%');
	await expect(page.locator('#primary-sub')).toHaveText('Slope angle: 14.57°');
	await expect(page.locator('#result-grid')).toContainText('200 m');
	await expect(page.locator('#result-grid')).toContainText('N 36.9° E');
	await expect(page.locator('#steps-list li')).toHaveCount(4);
});

test('DEM mode: Horn algorithm gives 26.93% and aspect 248.2°', async ({
	page,
}) => {
	await page.getByRole('tab', { name: '3×3 DEM Grid' }).click();
	await expect(page.locator('#primary-result')).toHaveText('26.93%');
	await expect(page.locator('#result-grid')).toContainText('0.25');
	await expect(page.locator('#result-grid')).toContainText('WSW');
});

test('profile mode: 120 to 490 over 2000 m gives 18.5%', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Terrain Profile' }).click();
	await expect(page.locator('#primary-result')).toHaveText('18.5%');
	await expect(page.locator('#result-grid')).toContainText('D — Moderately steep');
});

test('zero cell size shows an error, not a slope', async ({ page }) => {
	await page.getByRole('tab', { name: '3×3 DEM Grid' }).click();
	await page.locator('#cell-input').fill('0');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('greater than zero');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
