/**
 * parallel-perpendicular.spec.ts — parallel and perpendicular line
 * calculator behavior. Modes, spec examples, horizontal/vertical
 * special cases, coincident lines, graph sync, worked-example cards,
 * and the 390px overflow check.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/parallel-perpendicular-line-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example (parallel to y = 2x + 1 through (3, 4))', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('y = 2x − 2');
	await expect(page.locator('#res-ref-slope')).toHaveText('2');
	await expect(page.locator('#res-ref-equation')).toHaveText('y = 2x + 1');
	await expect(page.locator('#res-new-slope')).toHaveText('2');
	await expect(page.locator('#res-new-equation')).toHaveText('y = 2x − 2');
	await expect(page.locator('#res-relationship')).toHaveText('Parallel');
	await expect(page.locator('#res-intersection')).toContainText('never meet');
	await expect(page.locator('#steps-list li')).toHaveCount(4);
	await expect(page.locator('#graph-container svg')).toBeVisible();
});

test('perpendicular mode: y = 2x + 1 through (3, 4) gives y = −0.5x + 5.5', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Perpendicular' }).click();
	await expect(page.locator('#primary-result')).toHaveText('y = −0.5x + 5.5');
	await expect(page.locator('#res-new-slope')).toHaveText('−1/2');
	await expect(page.locator('#res-relationship')).toHaveText('Perpendicular');
	await expect(page.locator('#res-intersection')).toHaveText('(9/5, 23/5)');
});

test('perpendicular to a horizontal line is vertical', async ({ page }) => {
	await page.getByRole('tab', { name: 'Perpendicular' }).click();
	await page.getByLabel('Reference slope').fill('0');
	await page
		.locator('#panel-slope-point')
		.getByLabel('X', { exact: true })
		.fill('0');
	await page
		.locator('#panel-slope-point')
		.getByLabel('Y', { exact: true })
		.fill('3');
	await page
		.locator('fieldset', { hasText: 'Point the new line passes through' })
		.getByLabel('X', { exact: true })
		.fill('2');
	await page
		.locator('fieldset', { hasText: 'Point the new line passes through' })
		.getByLabel('Y', { exact: true })
		.fill('5');
	await page.getByRole('button', { name: 'Calculate Line' }).click();
	await expect(page.locator('#primary-result')).toHaveText('x = 2');
	await expect(page.locator('#res-new-slope')).toHaveText('Undefined');
	await expect(page.locator('#res-intersection')).toHaveText('(2, 3)');
});

test('parallel to a vertical line stays vertical', async ({ page }) => {
	await page.getByLabel('Vertical reference line').check();
	await page
		.locator('#panel-slope-point')
		.getByLabel('X', { exact: true })
		.fill('4');
	await page
		.locator('#panel-slope-point')
		.getByLabel('Y', { exact: true })
		.fill('0');
	await page
		.locator('fieldset', { hasText: 'Point the new line passes through' })
		.getByLabel('X', { exact: true })
		.fill('1');
	await page
		.locator('fieldset', { hasText: 'Point the new line passes through' })
		.getByLabel('Y', { exact: true })
		.fill('2');
	await page.getByRole('button', { name: 'Calculate Line' }).click();
	await expect(page.locator('#primary-result')).toHaveText('x = 1');
	await expect(page.locator('#res-ref-slope')).toHaveText('Undefined');
});

test('equation input: y = 2x + 1 through (3, 4) gives the parallel line', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Equation & Point' }).click();
	await page.getByLabel('Reference equation').fill('y = 2x + 1');
	await page.getByRole('button', { name: 'Calculate Line' }).click();
	await expect(page.locator('#primary-result')).toHaveText('y = 2x − 2');
});

test('two-points input: (0, 1) and (1, 3) define y = 2x + 1', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await page.getByRole('button', { name: 'Calculate Line' }).click();
	await expect(page.locator('#res-ref-equation')).toHaveText('y = 2x + 1');
	await expect(page.locator('#primary-result')).toHaveText('y = 2x − 2');
});

test('coincident lines are identified separately', async ({ page }) => {
	await page
		.locator('fieldset', { hasText: 'Point the new line passes through' })
		.getByLabel('X', { exact: true })
		.fill('1');
	await page
		.locator('fieldset', { hasText: 'Point the new line passes through' })
		.getByLabel('Y', { exact: true })
		.fill('3');
	await page.getByRole('button', { name: 'Calculate Line' }).click();
	await expect(page.locator('#primary-result')).toHaveText('y = 2x + 1');
	await expect(page.locator('#res-relationship')).toHaveText('Coincident');
	await expect(page.locator('#res-intersection')).toContainText('same line');
	await expect(page.locator('#primary-note')).toContainText('Coincident');
});

test('identical reference points show a validation error', async ({ page }) => {
	await page.getByRole('tab', { name: 'Two Points' }).click();
	await page.getByLabel('X₂', { exact: true }).fill('0');
	await page.getByLabel('Y₂', { exact: true }).fill('1');
	await page.getByRole('button', { name: 'Calculate Line' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('two distinct points');
	await expect(page.locator('#result-content')).toBeHidden();
});

test('worked-example card Try This Example populates the calculator', async ({
	page,
}) => {
	await page
		.locator('.example-card', { hasText: 'Example 2 — Perpendicular line' })
		.getByRole('button', { name: 'Try This Example' })
		.click();
	await expect(page.locator('#primary-result')).toHaveText('y = −0.5x + 5.5');
	await expect(page.locator('#res-intersection')).toHaveText('(9/5, 23/5)');
});

test('graph through point is draggable and updates the inputs', async ({
	page,
}) => {
	const through = page.locator('#graph-container circle[role="slider"]');
	await expect(through).toBeVisible();
	const box = await through.boundingBox();
	expect(box).not.toBeNull();
	await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
	await page.mouse.down();
	await page.mouse.move(box!.x + 80, box!.y, { steps: 8 });
	await page.mouse.up();
	const x = await page
		.locator('fieldset', { hasText: 'Point the new line passes through' })
		.getByLabel('X', { exact: true })
		.inputValue();
	expect(Number(x)).toBeGreaterThan(3);
});

test('copy result copies a plain-text summary', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.getByRole('button', { name: 'Copy Result' }).click();
	await expect(page.locator('#copy-feedback')).toHaveText('Copied to clipboard.');
	const text = await page.evaluate(() => navigator.clipboard.readText());
	expect(text).toContain('Reference line: y = 2x + 1');
	expect(text).toContain('New line: y = 2x − 2');
});

test('no horizontal overflow at 390x844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/parallel-perpendicular-line-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
