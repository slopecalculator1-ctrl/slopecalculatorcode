/**
 * feet-inches-slope-calculator.spec.ts — feet and inches slope page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/feet-inches-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('10%');
	await expect(page.locator('#result-grid')).toContainText('5.71°');});

test('1 ft over 12 ft gives 8.33%', async ({ page }) => {
	await page.locator('#riseFt').fill('1');
	await page.locator('#riseIn').fill('0');
	await page.locator('#runFt').fill('12');
	await page.locator('#runIn').fill('0');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('8.33%');
});

test('vertical input shows undefined', async ({ page }) => {
	await page.locator('#riseFt').fill('2');
	await page.locator('#riseIn').fill('0');
	await page.locator('#runFt').fill('0');
	await page.locator('#runIn').fill('0');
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
