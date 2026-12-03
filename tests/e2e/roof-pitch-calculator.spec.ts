/**
 * roof-pitch-calculator.spec.ts — roof pitch page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/roof-pitch-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('26.57°');
	await expect(page.locator('#result-grid')).toContainText('50%');});

test('rafter mode: 7/12 over 16 ft gives 18.52 ft', async ({ page }) => {
	await page.getByRole('tab', { name: 'Rafter Length' }).click();
	await page.locator('#rafterPitchX').fill('7');
	await page.getByLabel('Horizontal run (feet)').fill('16');
	await page.getByRole('button', { name: 'Calculate Pitch' }).click();
	await expect(page.locator('#primary-result')).toHaveText('18.52 ft');
});

test('flat roof (0/12) gives 0°', async ({ page }) => {
	await page.locator('#pitchX').fill('0');
	await page.getByRole('button', { name: 'Calculate Pitch' }).click();
	await expect(page.locator('#primary-result')).toHaveText('0°');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
