/**
 * equation-of-line.spec.ts — equation of a line calculator behavior.
 * Modes, spec example with all four forms, vertical/horizontal/identical
 * cases, and no horizontal overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/line-equation-calculator/');
	await expect(page.locator('#el-primary')).toBeVisible();
});

test('initial state shows the worked example (1, 3) and (4, 9) in all forms', async ({
	page,
}) => {
	await expect(page.locator('#el-primary')).toHaveText('y = 2x + 1');
	await expect(page.locator('#el-res-slope')).toHaveText('2');
	await expect(page.locator('#el-res-slope-intercept')).toHaveText('y = 2x + 1');
	await expect(page.locator('#el-res-point-slope')).toHaveText('y − 3 = 2(x − 1)');
	await expect(page.locator('#el-res-standard')).toHaveText('2x − y = −1');
	await expect(page.locator('#el-res-general')).toHaveText('2x − y = −1');
	await expect(page.locator('#el-res-y-intercept')).toHaveText('1');
	await expect(page.locator('#el-res-x-intercept')).toHaveText('-1/2');
	await expect(page.locator('#el-steps-list')).toContainText('m = 2');
	await expect(page.locator('#el-steps-list')).toContainText('b = 1');
});

test('point and slope mode: slope 2 through (1, 3) gives the same line', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Point & Slope' }).click();
	await page.locator('#el-ps-x1').fill('1');
	await page.locator('#el-ps-y1').fill('3');
	await page.locator('#el-ps-m').fill('2');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#el-primary')).toHaveText('y = 2x + 1');
	await expect(page.locator('#el-res-point-slope')).toHaveText('y − 3 = 2(x − 1)');
	await expect(page.locator('#el-res-standard')).toHaveText('2x − y = −1');
});

test('vertical line (4, 1) and (4, 7) gives x = 4', async ({ page }) => {
	await page.locator('#el-x1').fill('4');
	await page.locator('#el-y1').fill('1');
	await page.locator('#el-x2').fill('4');
	await page.locator('#el-y2').fill('7');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#el-primary')).toHaveText('x = 4');
	await expect(page.locator('#el-res-slope')).toHaveText('Undefined');
	await expect(page.locator('#el-res-slope-intercept')).toHaveText('—');
	await expect(page.locator('#el-res-point-slope')).toHaveText('—');
	await expect(page.locator('#el-res-standard')).toHaveText('x = 4');
	await expect(page.locator('#el-res-general')).toHaveText('x = 4');
	await expect(page.locator('#el-res-classification')).toHaveText('Vertical line');
});

test('horizontal line (0, 5) and (3, 5) gives y = 5', async ({ page }) => {
	await page.locator('#el-x1').fill('0');
	await page.locator('#el-y1').fill('5');
	await page.locator('#el-x2').fill('3');
	await page.locator('#el-y2').fill('5');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#el-primary')).toHaveText('y = 5');
	await expect(page.locator('#el-res-slope')).toHaveText('0');
	await expect(page.locator('#el-res-x-intercept')).toHaveText('—');
});

test('identical points show an error, not a line', async ({ page }) => {
	await page.locator('#el-x1').fill('2');
	await page.locator('#el-y1').fill('3');
	await page.locator('#el-x2').fill('2');
	await page.locator('#el-y2').fill('3');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#el-calc-error')).toBeVisible();
	await expect(page.locator('#el-calc-error')).toContainText('two distinct points');
});

test('try this example loads the vertical-line example', async ({ page }) => {
	const cards = page.locator('.example-card');
	await cards.nth(1).getByRole('button', { name: 'Try This Example' }).click();
	await expect(page.locator('#el-primary')).toHaveText('x = 4');
	await expect(page.locator('#el-res-slope')).toHaveText('Undefined');
});

test('dragging a point updates the inputs and the equation', async ({ page }) => {
	const pointB = page.locator('#el-graph-container circle[data-point="1"]');
	await expect(pointB).toBeVisible();
	await pointB.focus();
	await page.keyboard.press('ArrowUp');
	await expect(page.locator('#el-y2')).toHaveValue('10');
	await expect(page.locator('#el-primary')).toHaveText('y = 7/3x + 2/3');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/line-equation-calculator/');
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
