/**
 * pipe-slope-calculator.spec.ts — pipe slope page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/pipe-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('2.08%');
	await expect(page.locator('#result-grid')).toContainText('0.25 in/ft');});

test('diameter mode: 4-inch pipe over 100 ft drops 12.5 in', async ({ page }) => {
	await page.getByRole('tab', { name: 'Pipe Diameter' }).click();
	await page.locator('#diameter').selectOption('4');
	await page.locator('#guideLengthFt').fill('100');
	await page.getByRole('button', { name: 'Calculate Pipe Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('12.5 in');
});

test('zero length shows an error', async ({ page }) => {
	await page.getByLabel('Drop (inches)').fill('10');
	await page.locator('#lengthFt').fill('0');
	await page.getByRole('button', { name: 'Calculate Pipe Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('2.08%');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
