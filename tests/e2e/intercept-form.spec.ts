/**
 * intercept-form.spec.ts — slope-intercept form calculator behavior.
 * Modes, spec examples, vertical/identical/degenerate cases, validation,
 * and no horizontal overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/slope-intercept-form-calculator/');
	await expect(page.locator('#if-primary')).toBeVisible();
});

test('initial state shows the worked example m = 3, b = 1 with y = 3x + 1', async ({
	page,
}) => {
	await expect(page.locator('#if-primary')).toHaveText('y = 3x + 1');
	await expect(page.locator('#if-res-slope')).toHaveText('3');
	await expect(page.locator('#if-res-y-intercept')).toHaveText('1');
	await expect(page.locator('#if-res-x-intercept')).toHaveText('-1/3');
	await expect(page.locator('#if-res-standard')).toHaveText('3x − y = −1');
	await expect(page.locator('#if-res-classification')).toHaveText('Positive slope');
	await expect(page.locator('#if-steps-list li')).toHaveCount(5);
	await expect(page.locator('#if-steps-list')).toContainText('b = 1');
});

test('slope and point mode: m = 3 through (2, 7) gives y = 3x + 1', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Slope & Point' }).click();
	await page.locator('#if-sp-m').fill('3');
	await page.locator('#if-sp-x1').fill('2');
	await page.locator('#if-sp-y1').fill('7');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-primary')).toHaveText('y = 3x + 1');
	await expect(page.locator('#if-res-y-intercept')).toHaveText('1');
	await expect(page.locator('#if-steps-list')).toContainText('b = 7 − 3 × 2 = 7 − 6 = 1');
});

test('convert mode: 2x + 4y = 12 gives y = −0.5x + 3', async ({ page }) => {
	await page.getByRole('tab', { name: 'Convert Equation' }).click();
	await page.locator('#if-convert-eq').fill('2x + 4y = 12');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-primary')).toHaveText('y = −0.5x + 3');
	await expect(page.locator('#if-res-slope')).toHaveText('-1/2 (≈ -0.5)');
	await expect(page.locator('#if-res-y-intercept')).toHaveText('3');
	await expect(page.locator('#if-steps-list')).toContainText('m = −1/2, b = 3');
});

test('find y-intercept mode: 2x + 4y = 12 gives b = 3', async ({ page }) => {
	await page.getByRole('tab', { name: 'Find Y-Intercept' }).click();
	await page.locator('#if-yint-eq').fill('2x + 4y = 12');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-primary')).toHaveText('y = −0.5x + 3');
	await expect(page.locator('#if-res-y-intercept')).toHaveText('3');
});

test('convert mode: vertical equation x = 4 has no slope-intercept form', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Convert Equation' }).click();
	await page.locator('#if-convert-eq').fill('x = 4');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-primary')).toHaveText('x = 4');
	await expect(page.locator('#if-primary-note')).toContainText('cannot be written');
	await expect(page.locator('#if-res-slope')).toHaveText('Undefined');
});

test('convert mode: 0x + 0y = 0 is degenerate and shows an error', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Convert Equation' }).click();
	await page.locator('#if-convert-eq').fill('0x + 0y = 0');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-calc-error')).toBeVisible();
	await expect(page.locator('#if-calc-error')).toContainText('does not determine a unique straight line');
});

test('two-points mode: identical points show an error, not a line', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await page.locator('#if-x1').fill('2');
	await page.locator('#if-y1').fill('3');
	await page.locator('#if-x2').fill('2');
	await page.locator('#if-y2').fill('3');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-calc-error')).toBeVisible();
	await expect(page.locator('#if-calc-error')).toContainText('two distinct points');
});

test('two-points mode: vertical points report no slope-intercept form', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await page.locator('#if-x1').fill('3');
	await page.locator('#if-y1').fill('1');
	await page.locator('#if-x2').fill('3');
	await page.locator('#if-y2').fill('8');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-primary')).toHaveText('x = 3');
	await expect(page.locator('#if-res-classification')).toHaveText('Vertical line');
});

test('horizontal line m = 0 has no x-intercept', async ({ page }) => {
	await page.locator('#if-m').fill('0');
	await page.locator('#if-b').fill('5');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-primary')).toHaveText('y = 5');
	await expect(page.locator('#if-res-x-intercept')).toHaveText('—');
});

test('non-numeric input shows a validation error', async ({ page }) => {
	await page.locator('#if-m').fill('abc');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#if-calc-error')).toBeVisible();
	await expect(page.locator('#if-calc-error')).toContainText('Enter a valid numerical value.');
});

test('try this example loads the slope-and-point example', async ({ page }) => {
	await page
		.getByRole('button', { name: 'Try This Example' })
		.first()
		.click();
	await expect(page.locator('#if-primary')).toHaveText('y = 3x + 1');
	await expect(page.locator('#if-res-y-intercept')).toHaveText('1');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/slope-intercept-form-calculator/');
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
