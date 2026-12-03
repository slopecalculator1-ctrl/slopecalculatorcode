/**
 * point-slope.spec.ts — point-slope form calculator behavior.
 * Modes, spec examples, vertical/identical cases, negative coordinates,
 * and no horizontal overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/point-slope-form-calculator/');
	await expect(page.locator('#ps-primary')).toBeVisible();
});

test('initial state shows the worked example (2, 5) with m = 3', async ({
	page,
}) => {
	await expect(page.locator('#ps-primary')).toHaveText('y − 5 = 3(x − 2)');
	await expect(page.locator('#ps-res-slope')).toHaveText('3');
	await expect(page.locator('#ps-res-slope-intercept')).toHaveText('y = 3x − 1');
	await expect(page.locator('#ps-res-standard')).toHaveText('3x − y = 1');
	await expect(page.locator('#ps-res-y-intercept')).toHaveText('-1');
	await expect(page.locator('#ps-res-x-intercept')).toHaveText('1/3');
	await expect(page.locator('#ps-steps-list li')).toHaveCount(5);
	await expect(page.locator('#ps-steps-list')).toContainText('y − 5 = 3(x − 2)');
});

test('point and slope mode: (−2, 4) with m = −1/2, no double negatives', async ({
	page,
}) => {
	await page.locator('#ps-x1').fill('-2');
	await page.locator('#ps-y1').fill('4');
	await page.locator('#ps-m').fill('-1/2');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#ps-primary')).toHaveText('y − 4 = −0.5(x + 2)');
	await expect(page.locator('#ps-res-slope-intercept')).toHaveText('y = −0.5x + 3');
	await expect(page.locator('#ps-primary')).not.toContainText('--');
	await expect(page.locator('#ps-steps-list')).toContainText('y − 4 = −0.5(x + 2)');
});

test('two-points mode: (2, 5) and (3, 8) give y − 5 = 3(x − 2)', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await page.locator('#ps-tp-x1').fill('2');
	await page.locator('#ps-tp-y1').fill('5');
	await page.locator('#ps-tp-x2').fill('3');
	await page.locator('#ps-tp-y2').fill('8');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#ps-primary')).toHaveText('y − 5 = 3(x − 2)');
	await expect(page.locator('#ps-res-slope-intercept')).toHaveText('y = 3x − 1');
});

test('two-points mode: vertical points give x = x₁ with no point-slope form', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await page.locator('#ps-tp-x1').fill('3');
	await page.locator('#ps-tp-y1').fill('1');
	await page.locator('#ps-tp-x2').fill('3');
	await page.locator('#ps-tp-y2').fill('8');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#ps-primary')).toHaveText('x = 3');
	await expect(page.locator('#ps-primary-note')).toContainText('no point-slope form');
	await expect(page.locator('#ps-res-slope')).toHaveText('Undefined');
});

test('two-points mode: identical points show an error, not a line', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await page.locator('#ps-tp-x1').fill('2');
	await page.locator('#ps-tp-y1').fill('3');
	await page.locator('#ps-tp-x2').fill('2');
	await page.locator('#ps-tp-y2').fill('3');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#ps-calc-error')).toBeVisible();
	await expect(page.locator('#ps-calc-error')).toContainText('two distinct points');
});

test('horizontal line with m = 0 gives y = y₁', async ({ page }) => {
	await page.locator('#ps-x1').fill('0');
	await page.locator('#ps-y1').fill('4');
	await page.locator('#ps-m').fill('0');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#ps-res-slope-intercept')).toHaveText('y = 4');
	await expect(page.locator('#ps-res-classification')).toHaveText('Zero slope');
});

test('dragging the anchor point updates the inputs', async ({ page }) => {
	const anchor = page.locator('#ps-graph-container circle[data-point="0"]');
	await expect(anchor).toBeVisible();
	await anchor.focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.locator('#ps-x1')).toHaveValue('3');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/point-slope-form-calculator/');
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
