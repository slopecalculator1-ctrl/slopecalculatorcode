/**
 * height-distance-slope-calculator.spec.ts — height and distance slope page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/height-distance-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('15%');
	await expect(page.locator('#result-grid')).toContainText('2022.37');});

test('height and distance mode: 15 over 100 gives 15%', async ({ page }) => {
	await page.getByLabel('Height change').fill('15');
	await page.locator('#run').fill('100');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('15%');
});

test('zero distance shows undefined slope', async ({ page }) => {
	await page.getByLabel('Height change').fill('15');
	await page.locator('#run').fill('0');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	// Run of zero means no finite slope; the page reports Undefined.
	await expect(page.locator('#primary-result')).toHaveText('Undefined');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
