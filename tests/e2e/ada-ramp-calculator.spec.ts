/**
 * ada-ramp-calculator.spec.ts — ADA ramp page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/ada-ramp-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('30 ft');
	await expect(page.locator('#result-grid')).toContainText('1:12 (8.33%)');});

test('check mode: 9 over 100 is not compliant', async ({ page }) => {
	await page.getByRole('tab', { name: 'Check a Ramp' }).click();
	await page.locator('#checkRiseIn').fill('9');
	await page.locator('#checkRunIn').fill('100');
	await page.getByRole('button', { name: 'Calculate Ramp' }).click();
	await expect(page.locator('#primary-result')).toHaveText('Not compliant');
});

test('36-inch rise needs two runs', async ({ page }) => {
	await page.getByLabel('Total rise (inches)').fill('36');
	await page.getByRole('button', { name: 'Calculate Ramp' }).click();
	await expect(page.locator('#primary-result')).toHaveText('36 ft');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
