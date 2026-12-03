/**
 * slope-to-degrees.spec.ts — slope to degrees calculator behavior.
 * Modes, spec examples, angle conventions, singular-angle handling,
 * graph sync, worked-example cards, and the 390px overflow check.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/slope-to-degrees-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example (slope 1) at 45°', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('45°');
	await expect(page.locator('#res-slope')).toHaveText('1');
	await expect(page.locator('#res-signed')).toHaveText('45°');
	await expect(page.locator('#res-inclination')).toHaveText('45°');
	await expect(page.locator('#res-percent')).toHaveText('100%');
	await expect(page.locator('#steps-list li')).toHaveCount(4);
	await expect(page.locator('#graph-container svg')).toBeVisible();
});

test('slope 0.5 gives about 26.57°', async ({ page }) => {
	await page.getByLabel('Slope', { exact: true }).fill('0.5');
	await page.getByRole('button', { name: 'Convert to Degrees' }).click();
	await expect(page.locator('#primary-result')).toHaveText('≈ 26.57°');
	await expect(page.locator('#res-signed')).toHaveText('≈ 26.57°');
});

test('slope -1 gives signed -45° and inclination 135°', async ({ page }) => {
	await page.getByLabel('Slope', { exact: true }).fill('-1');
	await page.getByRole('button', { name: 'Convert to Degrees' }).click();
	await expect(page.locator('#primary-result')).toHaveText('−45°');
	await expect(page.locator('#res-signed')).toHaveText('−45°');
	await expect(page.locator('#res-inclination')).toHaveText('135°');
});

test('degrees to slope: 30° gives slope about 0.57735', async ({ page }) => {
	await page.getByRole('tab', { name: 'Degrees to Slope' }).click();
	await page.getByLabel('Angle (degrees)').fill('30');
	await page.getByRole('button', { name: 'Convert to Degrees' }).click();
	await expect(page.locator('#res-slope-decimal')).toHaveText('0.57735');
	// The signed angle is recomputed from the rounded slope 0.57735,
	// which is tan(30°) at the displayed 5 decimals, so it renders
	// as exactly 30° rather than approximately.
	await expect(page.locator('#res-signed')).toHaveText('30°');
});

test('degrees to slope: 90° is singular and shows an error, not a huge slope', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Degrees to Slope' }).click();
	await page.getByLabel('Angle (degrees)').fill('90');
	await page.getByRole('button', { name: 'Convert to Degrees' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('undefined');
	await expect(page.locator('#result-content')).toBeHidden();
});

test('percent to degrees: 100% gives 45°', async ({ page }) => {
	await page.getByRole('tab', { name: 'Percent to Degrees' }).click();
	await page.getByLabel('Slope percentage').fill('100');
	await page.getByRole('button', { name: 'Convert to Degrees' }).click();
	await expect(page.locator('#primary-result')).toHaveText('45°');
	await expect(page.locator('#res-slope')).toHaveText('1');
});

test('angle slider updates the slope', async ({ page }) => {
	await page.getByRole('tab', { name: 'Degrees to Slope' }).click();
	await page.locator('#angle-slider').fill('45');
	await expect(page.locator('#res-slope')).toHaveText('1');
});

test('worked-example card Try This Example populates the calculator', async ({
	page,
}) => {
	await page
		.locator('.example-card', { hasText: 'Example 5 — Negative slope' })
		.getByRole('button', { name: 'Try This Example' })
		.click();
	await expect(page.locator('#primary-result')).toHaveText('−45°');
	await expect(page.locator('#res-inclination')).toHaveText('135°');
});

test('invalid input shows a validation error', async ({ page }) => {
	await page.getByLabel('Slope', { exact: true }).fill('abc');
	await page.getByRole('button', { name: 'Convert to Degrees' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('valid numerical value');
});

test('empty input after reset shows incomplete state', async ({ page }) => {
	await page.getByRole('button', { name: 'Reset', exact: true }).click();
	await expect(page.locator('#result-content')).toBeHidden();
	await page.getByRole('button', { name: 'Convert to Degrees' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
});

test('copy result copies a plain-text summary', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.getByRole('button', { name: 'Copy Result' }).click();
	await expect(page.locator('#copy-feedback')).toHaveText('Copied to clipboard.');
	const text = await page.evaluate(() => navigator.clipboard.readText());
	expect(text).toContain('Signed angle: 45°');
	expect(text).toContain('Inclination: 45°');
});

test('no horizontal overflow at 390x844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/slope-to-degrees-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(1);
});
