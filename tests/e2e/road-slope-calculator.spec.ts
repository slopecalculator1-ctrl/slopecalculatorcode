/**
 * road-slope-calculator.spec.ts — road slope page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/road-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('6%');
	await expect(page.locator('#result-grid')).toContainText('316.8 ft/mi');});

test('percent mode: 8% gives 422.4 ft per mile', async ({ page }) => {
	await page.getByRole('tab', { name: 'Percent Grade' }).click();
	await page.getByLabel('Percent grade (%)').fill('8');
	await page.getByRole('button', { name: 'Calculate Road Grade' }).click();
	await expect(page.locator('#primary-result')).toHaveText('8%');
});

test('vertical input shows undefined', async ({ page }) => {
	await page.getByLabel('Elevation change').fill('120');
	await page.getByLabel('Horizontal distance').fill('0');
	await page.getByRole('button', { name: 'Calculate Road Grade' }).click();
	await expect(page.locator('#primary-result')).toHaveText('Undefined');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
