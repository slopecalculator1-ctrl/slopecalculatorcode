/**
 * slope-from-table.spec.ts — slope-from-table calculator behavior (P02).
 * Default example, non-collinear / vertical / identical edge cases,
 * example loading, and the 390×844 no-overflow check.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/table-slope-calculator/');
	await expect(page.locator('#primary-slope')).toBeVisible();
});

test('initial state shows the worked example (1,3),(3,7),(5,11) with slope 2', async ({
	page,
}) => {
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.locator('#res-classification')).toHaveText(
		'Constant slope (collinear)',
	);
	await expect(page.locator('#res-equation')).toHaveText('y = 2x + 1');
	await expect(page.locator('#res-y-intercept')).toHaveText('1');
	await expect(page.locator('#res-intervals')).toContainText('Rows 1 → 2: 2');
	await expect(page.locator('#res-intervals')).toContainText('Rows 2 → 3: 2');
	await expect(page.locator('#res-selected')).toContainText('2');
	await expect(page.locator('#steps-list li')).toHaveCount(5);
	await expect(page.locator('#steps-list')).toContainText('y = 2x + 1');
});

test('non-collinear table shows no single constant slope', async ({
	page,
}) => {
	await page.getByLabel('Row 3 Y value').fill('12');
	await expect(page.locator('#primary-slope')).toHaveText('No single slope');
	await expect(page.locator('#res-classification')).toHaveText(
		'Nonconstant slopes (not collinear)',
	);
	await expect(page.locator('#res-intervals')).toContainText('Rows 2 → 3: 5/2');
	await expect(page.locator('#primary-note')).toContainText('Nonconstant slopes');
	await expect(page.locator('#res-equation')).toHaveText('—');
});

test('identical rows show no unique line (not a slope)', async ({ page }) => {
	await page.getByLabel('Row 2 X value').fill('1');
	await page.getByLabel('Row 2 Y value').fill('3');
	await expect(page.locator('#primary-slope')).toHaveText('No unique line');
	await expect(page.locator('#res-classification')).toHaveText('Identical points');
	await expect(page.locator('#calc-error')).toBeHidden();
});

test('vertical interval shows undefined slope', async ({ page }) => {
	await page.getByLabel('Row 1 X value').fill('3');
	await page.getByLabel('Row 1 Y value').fill('1');
	await page.getByLabel('Row 2 X value').fill('3');
	await page.getByLabel('Row 2 Y value').fill('8');
	await page.getByRole('button', { name: 'Remove row 3' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('Undefined');
	await expect(page.locator('#res-classification')).toHaveText('Vertical interval');
	await expect(page.locator('#res-intervals')).toContainText('undefined');
});

test('non-numeric input shows a validation error, not a stale result', async ({
	page,
}) => {
	await page.getByLabel('Row 2 X value').fill('abc');
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText(
		'Enter a valid numerical value.',
	);
	await expect(page.locator('#result-content')).toBeHidden();
});

test('Try This Example loads the non-collinear example', async ({ page }) => {
	await page.getByRole('button', { name: 'Try This Example' }).nth(1).click();
	await expect(page.locator('#primary-slope')).toHaveText('No single slope');
	await expect(page.getByLabel('Row 3 Y value')).toHaveValue('12');
});

test('Try This Example loads the zero-slope example', async ({ page }) => {
	await page.getByRole('button', { name: 'Try This Example' }).nth(2).click();
	await expect(page.locator('#primary-slope')).toHaveText('0');
	await expect(page.locator('#res-equation')).toHaveText('y = 5');
});

test('graph mode shows the selected-point inputs in sync with the table', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Graph input' }).click();
	await expect(page.locator('#tg-ax')).toHaveValue('1');
	await expect(page.locator('#tg-ay')).toHaveValue('3');
	await expect(page.locator('#tg-bx')).toHaveValue('3');
	await expect(page.locator('#tg-by')).toHaveValue('7');
	await page.locator('#tg-by').fill('9');
	// (1,3),(3,9),(5,11) has interval slopes 3 and 1 — non-collinear, so no single slope.
	await expect(page.locator('#primary-slope')).toHaveText('No single slope');
	await expect(page.getByLabel('Row 2 Y value')).toHaveValue('9');
});

test('add row extends the table and the interval list', async ({ page }) => {
	await page.getByRole('button', { name: 'Add row' }).click();
	await page.getByLabel('Row 4 X value').fill('7');
	await page.getByLabel('Row 4 Y value').fill('15');
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.locator('#res-intervals')).toContainText('Rows 3 → 4: 2');
});

test('no horizontal overflow at 390x844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/table-slope-calculator/');
	await expect(page.locator('#primary-slope')).toBeVisible();
	const overflow = await page.evaluate(
		() =>
			document.documentElement.scrollWidth -
			document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
