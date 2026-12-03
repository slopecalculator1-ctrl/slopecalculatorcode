/**
 * linear-regression-calculator.spec.ts — Linear Regression page behavior.
 * Page loads, calculator computes, edge cases behave, no horizontal
 * overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/linear-regression-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example (1,3),(3,7),(5,11) with y = 2x + 1', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('y = 2x + 1');
	await expect(page.locator('#res-slope')).toHaveText('2');
	await expect(page.locator('#res-intercept')).toHaveText('1');
	await expect(page.locator('#res-rsquared')).toHaveText('1');
	await expect(page.locator('#res-correlation')).toHaveText('1');
	await expect(page.locator('#res-n')).toHaveText('3');
	await expect(page.locator('#residuals-body tr')).toHaveCount(3);
	await expect(page.locator('#steps-list li')).toHaveCount(6);
});

test('scattered example: slope 3/5, intercept 11/5, R² = 3/5', async ({
	page,
}) => {
	await page.getByRole('button', { name: 'Try This Example' }).nth(1).click();
	await expect(page.locator('#res-slope')).toHaveText('3/5 (0.6)');
	await expect(page.locator('#res-intercept')).toHaveText('11/5 (2.2)');
	await expect(page.locator('#res-rsquared')).toHaveText('3/5 (0.6)');
	await expect(page.locator('#res-correlation')).toHaveText('0.7746');
	await expect(page.locator('#res-std-error')).toHaveText('0.8944');
	await expect(page.locator('#residuals-body tr')).toHaveCount(5);
});

test('identical x values show an error, not a slope', async ({ page }) => {
	const xInputs = page.locator('#table-body tr td:nth-child(2) input');
	await xInputs.nth(0).fill('2');
	await xInputs.nth(1).fill('2');
	await xInputs.nth(2).fill('2');
	await page.getByRole('button', { name: 'Calculate Regression' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('x values are equal');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
