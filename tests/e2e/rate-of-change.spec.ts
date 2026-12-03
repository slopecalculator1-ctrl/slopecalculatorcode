/**
 * rate-of-change.spec.ts — average rate of change calculator behavior (P10).
 * Default example, linear function, two-points mode, equal endpoints,
 * undefined-at-endpoint handling, and the 390×844 no-overflow check.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/average-rate-change-calculator/');
	await expect(page.locator('#primary-slope')).toBeVisible();
});

test('initial state shows f(x) = x^2 over [1, 3] with rate 4', async ({
	page,
}) => {
	await expect(page.locator('#primary-slope')).toHaveText('4');
	await expect(page.locator('#res-function')).toHaveText('f(x) = x^2');
	await expect(page.locator('#res-fa')).toHaveText('f(1) = 1');
	await expect(page.locator('#res-fb')).toHaveText('f(3) = 9');
	await expect(page.locator('#res-delta-x')).toHaveText('2');
	await expect(page.locator('#res-delta-y')).toHaveText('8');
	await expect(page.locator('#res-rate')).toHaveText('4');
	await expect(page.locator('#steps-list li')).toHaveCount(6);
	await expect(page.locator('#steps-list')).toContainText('(9 − 1)');
});

test('linear function has a constant rate: f(x) = 2x + 3 over [0, 4] -> 2', async ({
	page,
}) => {
	await page.getByLabel('Function f(x)').fill('2x+3');
	await page.getByLabel('a (start of interval)').fill('0');
	await page.getByLabel('b (end of interval)').fill('4');
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.locator('#res-fa')).toHaveText('f(0) = 3');
	await expect(page.locator('#res-fb')).toHaveText('f(4) = 11');
});

test('two-points mode: (0, 3) and (4, 11) -> rate 2', async ({ page }) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.locator('#res-fa')).toHaveText('f(0) = 3');
	await expect(page.locator('#res-fb')).toHaveText('f(4) = 11');
	await expect(page.locator('#res-delta-x')).toHaveText('4');
	await expect(page.locator('#res-delta-y')).toHaveText('8');
});

test('equal endpoints are invalid', async ({ page }) => {
	await page.getByLabel('b (end of interval)').fill('1');
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText(
		'The interval endpoints must be different.',
	);
	await expect(page.locator('#result-content')).toBeHidden();
});

test('function undefined at an endpoint is handled, not a stale result', async ({
	page,
}) => {
	await page.getByLabel('Function f(x)').fill('1/x');
	await page.getByLabel('a (start of interval)').fill('0');
	await page.getByLabel('b (end of interval)').fill('2');
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText(
		'The function is undefined at one or both interval endpoints.',
	);
	await expect(page.locator('#result-content')).toBeHidden();
});

test('unknown function is rejected with a clear message', async ({ page }) => {
	await page.getByLabel('Function f(x)').fill('evil(x)');
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('Unknown function');
});

test('Try This Example loads the linear example', async ({ page }) => {
	await page.getByRole('button', { name: 'Try This Example' }).nth(1).click();
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.getByLabel('Function f(x)')).toHaveValue('2x+3');
});

test('Try This Example loads the two-points example', async ({ page }) => {
	await page.getByRole('button', { name: 'Try This Example' }).nth(2).click();
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.getByRole('tab', { name: 'Two Points' })).toHaveAttribute(
		'aria-selected',
		'true',
	);
});

test('no horizontal overflow at 390x844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/average-rate-change-calculator/');
	await expect(page.locator('#primary-slope')).toBeVisible();
	const overflow = await page.evaluate(
		() =>
			document.documentElement.scrollWidth -
			document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
