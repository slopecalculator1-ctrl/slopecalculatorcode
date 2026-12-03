/**
 * metric-slope-calculator.spec.ts — metric slope page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/metric-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('5%');
	await expect(page.locator('#result-grid')).toContainText('50 mm/m');});

test('80 mm over 4 m gives 2%', async ({ page }) => {
	await page.locator('#riseValue').fill('80');
	await page.locator('#riseUnit').selectOption('mm');
	await page.locator('#runValue').fill('4');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('2%');
});

test('vertical input shows undefined', async ({ page }) => {
	await page.locator('#riseValue').fill('1');
	await page.locator('#runValue').fill('0');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('Undefined');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
