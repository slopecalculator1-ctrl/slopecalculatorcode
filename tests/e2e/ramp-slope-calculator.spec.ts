/**
 * ramp-slope-calculator.spec.ts — ramp slope page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/ramp-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('7.5%');
	await expect(page.locator('#result-grid')).toContainText('240.67');});

test('12 over 144 gives 8.33%', async ({ page }) => {
	await page.getByLabel('Rise (inches)').fill('12');
	await page.getByLabel('Run (inches)').fill('144');
	await page.getByRole('button', { name: 'Calculate Ramp Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('8.33%');
});

test('vertical input shows undefined', async ({ page }) => {
	await page.getByLabel('Rise (inches)').fill('6');
	await page.getByLabel('Run (inches)').fill('0');
	await page.getByRole('button', { name: 'Calculate Ramp Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('Undefined');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
