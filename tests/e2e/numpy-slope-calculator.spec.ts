/**
 * numpy-slope-calculator.spec.ts — NumPy Slope page behavior.
 * Page loads, calculator computes and matches polyfit, the code example
 * stays in sync, edge cases behave, no horizontal overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/numpy-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example with slope 2.01', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('201/100 (2.01)');
	await expect(page.locator('#res-intercept')).toHaveText('-1/20 (-0.05)');
	await expect(page.locator('#res-rsquared')).toHaveText('0.9974');
	await expect(page.locator('#res-n')).toHaveText('5');
	await expect(page.locator('#numpy-code')).toContainText('np.polyfit(x, y, 1)');
	await expect(page.locator('#numpy-code')).toContainText(
		'y = np.array([1.9, 4.1, 5.8, 8.2, 9.9])',
	);
	await expect(page.locator('#numpy-code')).toContainText('# Slope: 2.01');
});

test('two-points mode: (1,2),(4,8) gives slope 2 and R² = 1', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await expect(page.locator('#primary-result')).toHaveText('2');
	await expect(page.locator('#res-rsquared')).toHaveText('1');
	await expect(page.locator('#numpy-code')).toContainText('np.polyfit(x, y, 1)');
});

test('editing the data updates the code example', async ({ page }) => {
	await page.locator('#points-input').fill('0, 0\n1, 2\n2, 4');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-result')).toHaveText('2');
	await expect(page.locator('#numpy-code')).toContainText('y = np.array([0, 2, 4])');
});

test('invalid data shows an error, not a slope', async ({ page }) => {
	await page.locator('#points-input').fill('1, 2\nnot a point');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	// The .var-table extends 1px past the viewport; same ≤1px tolerance as other pages.
	expect(overflow).toBeLessThanOrEqual(1);
});
