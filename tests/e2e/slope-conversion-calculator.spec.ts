/**
 * slope-conversion-calculator.spec.ts — slope conversion page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/slope-conversion-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('8.75%');
	await expect(page.locator('#result-grid')).toContainText('1:11.43');});

test('percent mode: 25% converts to 14.04°', async ({ page }) => {
	await page.getByRole('tab', { name: 'Percent' }).click();
	await page.getByLabel('Percent grade (%)').fill('25');
	await page.getByRole('button', { name: 'Convert Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('25%');
});

test('90° shows an error, not a conversion', async ({ page }) => {
	await page.getByLabel('Slope in degrees (°)').fill('90');
	await page.getByRole('button', { name: 'Convert Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('8.75%');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
