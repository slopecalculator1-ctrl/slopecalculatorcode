/**
 * desmos-slope-calculator.spec.ts — Desmos Slope page behavior.
 * Page loads, all three modes compute, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/desmos-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example (1,2),(4,8) with slope 2', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('2');
	await expect(page.locator('#primary-sub')).toHaveText('y = 2x');
	await expect(page.locator('#result-grid')).toContainText('y = 2x');
});

test('equation mode: 2x + 4y = 12 gives slope -1/2', async ({ page }) => {
	await page.getByRole('tab', { name: 'Equation' }).click();
	await page.locator('#equation-input').fill('2x + 4y = 12');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-result')).toContainText('-1/2');
	await expect(page.locator('#result-grid')).toContainText('y = −0.5x + 3');
});

test('parallel mode: y = 3x + 1 through (2,5) gives y = 3x − 1', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Parallel & Perpendicular' }).click();
	await expect(page.locator('#primary-result')).toHaveText('3');
	await expect(page.locator('#result-grid')).toContainText('y = 3x − 1');
});

test('perpendicular mode: y = 3x + 1 through (2,5) gives slope -1/3', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Parallel & Perpendicular' }).click();
	await page.getByLabel('Perpendicular to the given line').check();
	await expect(page.locator('#primary-result')).toContainText('-1/3');
	await expect(page.locator('#result-grid')).toContainText('17/3');
});

test('identical points show no unique line, not a slope', async ({
	page,
}) => {
	await page.getByLabel('X₂').fill('1');
	await page.getByLabel('Y₂').fill('2');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('No unique line');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
