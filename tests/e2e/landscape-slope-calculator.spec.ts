/**
 * landscape-slope-calculator.spec.ts — landscape slope page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/landscape-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('20%');
	await expect(page.locator('#result-grid')).toContainText('11.31°');});

test('2 over 100 gives 2%', async ({ page }) => {
	await page.getByLabel('Elevation change').fill('2');
	await page.getByLabel('Horizontal distance').fill('100');
	await page.getByRole('button', { name: 'Calculate Landscape Grade' }).click();
	await expect(page.locator('#primary-result')).toHaveText('2%');
});

test('vertical input shows undefined', async ({ page }) => {
	await page.getByLabel('Elevation change').fill('5');
	await page.getByLabel('Horizontal distance').fill('0');
	await page.getByRole('button', { name: 'Calculate Landscape Grade' }).click();
	await expect(page.locator('#primary-result')).toHaveText('Undefined');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
