/**
 * slope-grade-calculator.spec.ts — slope grade page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/slope-grade-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example', async ({ page }) => {
	await expect(page.locator('#primary-result')).toHaveText('12%');
	await expect(page.locator('#result-grid')).toContainText('6.84°');});

test('rise and run mode: 5/20 gives 25%', async ({ page }) => {
	await page.getByLabel('Rise (vertical change)').fill('5');
	await page.getByLabel('Run (horizontal change)').fill('20');
	await page.getByRole('button', { name: 'Calculate Grade' }).click();
	await expect(page.locator('#primary-result')).toHaveText('25%');
});

test('vertical input shows undefined', async ({ page }) => {
	await page.getByLabel('Rise (vertical change)').fill('5');
	await page.getByLabel('Run (horizontal change)').fill('0');
	await page.getByRole('button', { name: 'Calculate Grade' }).click();
	await expect(page.locator('#primary-result')).toHaveText('Undefined');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
