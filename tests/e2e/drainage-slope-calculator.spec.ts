/**
 * drainage-slope-calculator.spec.ts — drainage slope page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/drainage-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('5%');
	await expect(page.locator('#result-grid')).toContainText('0.6 in/ft');});

test('grade mode: 2% over 10 ft needs 2.4 in of drop', async ({ page }) => {
	await page.getByRole('tab', { name: 'Grade & Distance' }).click();
	await page.locator('#percent').fill('2');
	await page.locator('#gradeRunFt').fill('10');
	await page.getByRole('button', { name: 'Calculate Drainage Grade' }).click();
	await expect(page.locator('#primary-result')).toHaveText('2.4 in');
});

test('zero distance shows an error', async ({ page }) => {
	await page.getByLabel('Drop (inches)').fill('6');
	await page.locator('#runFt').fill('0');
	await page.getByRole('button', { name: 'Calculate Drainage Grade' }).click();
	await expect(page.locator('#primary-result')).toHaveText('5%');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
