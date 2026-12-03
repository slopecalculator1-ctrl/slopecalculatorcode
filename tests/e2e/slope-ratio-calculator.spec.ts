/**
 * slope-ratio-calculator.spec.ts — ratio page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/slope-ratio-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the 1:12 example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('1:12');
	await expect(page.locator('#result-grid')).toContainText('8.33%');
	await expect(page.locator('#result-grid')).toContainText('4.76°');
	await expect(page.locator('#steps-list li')).toHaveCount(4);
});

test('rise and run mode: 1:2 gives 50% and 26.57°', async ({ page }) => {
	await page.getByLabel('Rise (vertical change)').fill('1');
	await page.getByLabel('Run (horizontal change)').fill('2');
	await page.getByRole('button', { name: 'Calculate Ratio' }).click();
	await expect(page.locator('#primary-result')).toHaveText('1:2');
	await expect(page.locator('#result-grid')).toContainText('50%');
	await expect(page.locator('#result-grid')).toContainText('26.57°');
});

test('percent mode: 50% converts to 1:2', async ({ page }) => {
	await page.getByRole('tab', { name: 'Percent Grade' }).click();
	await page.getByLabel('Percent grade (%)').fill('50');
	await page.getByRole('button', { name: 'Calculate Ratio' }).click();
	await expect(page.locator('#primary-result')).toHaveText('1:2');
});

test('vertical input shows undefined, not a ratio', async ({ page }) => {
	await page.getByLabel('Rise (vertical change)').fill('5');
	await page.getByLabel('Run (horizontal change)').fill('0');
	await page.getByRole('button', { name: 'Calculate Ratio' }).click();
	await expect(page.locator('#primary-result')).toHaveText('Undefined');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
