/**
 * slope-percentage.spec.ts — slope percentage calculator behavior.
 * Modes, spec examples, zero-run / validation cases, graph sync,
 * worked-example cards, and the 390px overflow check.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/slope-percentage-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example (rise 5, run 20) at 25%', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('25%');
	await expect(page.locator('#res-slope')).toHaveText('1/4');
	await expect(page.locator('#res-decimal')).toHaveText('0.25');
	await expect(page.locator('#res-rise')).toHaveText('5');
	await expect(page.locator('#res-run')).toHaveText('20');
	await expect(page.locator('#steps-list li')).toHaveCount(5);
	await expect(page.locator('#steps-list')).toContainText('(5 / 20)');
	await expect(page.locator('#graph-container svg')).toBeVisible();
});

test('decimal mode: slope -0.4 gives -40%', async ({ page }) => {
	await page.getByRole('tab', { name: 'Decimal Slope' }).click();
	await page.getByLabel('Slope (decimal)').fill('-0.4');
	await page.getByRole('button', { name: 'Calculate Percentage' }).click();
	await expect(page.locator('#primary-result')).toHaveText('−40%');
	await expect(page.locator('#res-slope')).toHaveText('−2/5');
});

test('fraction mode: 3/2 gives 150% (can exceed 100%)', async ({ page }) => {
	await page.getByRole('tab', { name: 'Fraction Slope' }).click();
	await page.getByLabel('Numerator').fill('3');
	await page.getByLabel('Denominator').fill('2');
	await page.getByRole('button', { name: 'Calculate Percentage' }).click();
	await expect(page.locator('#primary-result')).toHaveText('150%');
	await expect(page.locator('#res-slope')).toHaveText('3/2');
});

test('percent to decimal mode: 25% gives slope 0.25', async ({ page }) => {
	await page.getByRole('tab', { name: 'Percent to Decimal' }).click();
	await page.locator('#percent-input').fill('25');
	await page.getByRole('button', { name: 'Calculate Percentage' }).click();
	await expect(page.locator('#primary-result')).toHaveText('25%');
	await expect(page.locator('#primary-sub')).toContainText('1/4');
});

test('zero run shows a validation error and clears stale results', async ({
	page,
}) => {
	await page.getByLabel('Rise (vertical change)').fill('7');
	await page.getByLabel('Run (horizontal change)').fill('0');
	await page.getByRole('button', { name: 'Calculate Percentage' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('horizontal change is zero');
	await expect(page.locator('#result-content')).toBeHidden();
});

test('zero denominator in fraction mode shows a validation error', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Fraction Slope' }).click();
	await page.getByLabel('Numerator').fill('1');
	await page.getByLabel('Denominator').fill('0');
	await page.getByRole('button', { name: 'Calculate Percentage' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('denominator of a fraction cannot be zero');
});

test('invalid input shows a validation error', async ({ page }) => {
	await page.getByLabel('Rise (vertical change)').fill('abc');
	await page.getByRole('button', { name: 'Calculate Percentage' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('valid numerical value');
	await expect(page.locator('#result-content')).toBeHidden();
});

test('empty input after reset shows incomplete state', async ({ page }) => {
	await page.getByRole('button', { name: 'Reset', exact: true }).click();
	await expect(page.locator('#result-content')).toBeHidden();
	await expect(page.locator('#result-empty')).toBeVisible();
	await page.getByRole('button', { name: 'Calculate Percentage' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
});

test('worked-example card Try This Example populates the calculator', async ({
	page,
}) => {
	await page
		.locator('.example-card', { hasText: 'Example 2 — Negative slope' })
		.getByRole('button', { name: 'Try This Example' })
		.click();
	await expect(page.locator('#primary-result')).toHaveText('−40%');
});

test('graph endpoint is draggable and updates the inputs', async ({ page }) => {
	const endpoint = page.locator('#graph-container circle[role="slider"]');
	await expect(endpoint).toBeVisible();
	await endpoint.scrollIntoViewIfNeeded();
	const box = await endpoint.boundingBox();
	expect(box).not.toBeNull();
	await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
	await page.mouse.down();
	await page.mouse.move(box!.x + 80, box!.y, { steps: 8 });
	await page.mouse.up();
	const run = await page.getByLabel('Run (horizontal change)').inputValue();
	expect(Number(run)).toBeGreaterThan(20);
});

test('keyboard: arrow key moves the focused graph endpoint', async ({ page }) => {
	const endpoint = page.locator('#graph-container circle[role="slider"]');
	await endpoint.focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByLabel('Run (horizontal change)')).toHaveValue('21');
	await expect(page.locator('#primary-result')).toHaveText('≈ 23.81%');
});

test('copy result copies a plain-text summary', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.getByRole('button', { name: 'Copy Result' }).click();
	await expect(page.locator('#copy-feedback')).toHaveText('Copied to clipboard.');
	const text = await page.evaluate(() => navigator.clipboard.readText());
	expect(text).toContain('Slope percentage: 25%');
	expect(text).toContain('Slope: 1/4');
});

test('no horizontal overflow at 390x844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/slope-percentage-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
