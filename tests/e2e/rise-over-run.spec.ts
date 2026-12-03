/**
 * rise-over-run.spec.ts — rise over run calculator behavior.
 * Modes, spec examples, reverse-calculation guards, worked-example
 * cards, and the 390px overflow check.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/rise-over-run-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example (rise 6, run 8) with slope 3/4', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('3/4');
	await expect(page.locator('#res-slope')).toHaveText('3/4');
	await expect(page.locator('#res-slope-decimal')).toHaveText('0.75');
	await expect(page.locator('#res-rise')).toHaveText('6');
	await expect(page.locator('#res-run')).toHaveText('8');
	await expect(page.locator('#steps-list li')).toHaveCount(4);
	await expect(page.locator('#graph-container svg')).toBeVisible();
});

test('find rise: slope 2, run 5 gives rise 10', async ({ page }) => {
	await page.getByRole('tab', { name: 'Find Rise' }).click();
	await page
		.locator('#panel-find-rise')
		.getByLabel('Slope', { exact: true })
		.fill('2');
	await page
		.locator('#panel-find-rise')
		.getByLabel('Run (horizontal change)')
		.fill('5');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#primary-result')).toHaveText('10');
	await expect(page.locator('#res-rise')).toHaveText('10');
});

test('find run: rise 12, slope 3 gives run 4', async ({ page }) => {
	await page.getByRole('tab', { name: 'Find Run' }).click();
	await page
		.locator('#panel-find-run')
		.getByLabel('Rise (vertical change)')
		.fill('12');
	await page
		.locator('#panel-find-run')
		.getByLabel('Slope', { exact: true })
		.fill('3');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#primary-result')).toHaveText('4');
	await expect(page.locator('#res-run')).toHaveText('4');
});

test('run 0 gives no finite slope and clears stale results', async ({ page }) => {
	await page
		.locator('#panel-find-slope')
		.getByLabel('Rise (vertical change)')
		.fill('7');
	await page
		.locator('#panel-find-slope')
		.getByLabel('Run (horizontal change)')
		.fill('0');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('horizontal change is zero');
	await expect(page.locator('#result-content')).toBeHidden();
});

test('find run with slope 0 and rise 0 reports undetermined, not zero', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Find Run' }).click();
	await page
		.locator('#panel-find-run')
		.getByLabel('Rise (vertical change)')
		.fill('0');
	await page
		.locator('#panel-find-run')
		.getByLabel('Slope', { exact: true })
		.fill('0');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('undetermined');
	await expect(page.locator('#result-content')).toBeHidden();
});

test('find run with slope 0 and nonzero rise has no valid run', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Find Run' }).click();
	await page
		.locator('#panel-find-run')
		.getByLabel('Rise (vertical change)')
		.fill('5');
	await page
		.locator('#panel-find-run')
		.getByLabel('Slope', { exact: true })
		.fill('0');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('no valid finite run');
});

test('worked-example card Try This Example populates the calculator', async ({
	page,
}) => {
	await page
		.locator('.example-card', { hasText: 'Example 2 — Find the rise' })
		.getByRole('button', { name: 'Try This Example' })
		.click();
	await expect(page.locator('#primary-result')).toHaveText('10');
});

test('run-zero example card shows the error state, not a stale slope', async ({
	page,
}) => {
	await page
		.locator('.example-card', { hasText: 'Example 4 — Run of zero' })
		.getByRole('button', { name: 'Try This Example' })
		.click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#result-content')).toBeHidden();
});

test('invalid input shows a validation error', async ({ page }) => {
	await page
		.locator('#panel-find-slope')
		.getByLabel('Rise (vertical change)')
		.fill('abc');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('valid numerical value');
});

test('copy result copies a plain-text summary', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.getByRole('button', { name: 'Copy Result' }).click();
	await expect(page.locator('#copy-feedback')).toHaveText('Copied to clipboard.');
	const text = await page.evaluate(() => navigator.clipboard.readText());
	expect(text).toContain('Slope: 3/4');
	expect(text).toContain('Rise: 6');
	expect(text).toContain('Run: 8');
});

test('no horizontal overflow at 390x844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/rise-over-run-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
