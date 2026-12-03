/**
 * a11y.spec.ts — axe-core scans (desktop + mobile) and keyboard checks.
 * WCAG 2.2 AA target. Serious/critical violations fail the suite.
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('axe: no serious or critical violations on desktop homepage', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/');
	const results = await new AxeBuilder({ page }).analyze();
	const bad = results.violations.filter((v) =>
		['serious', 'critical'].includes(v.impact ?? ''),
	);
	expect(bad, JSON.stringify(bad, null, 2)).toEqual([]);
});

test('axe: no serious or critical violations on mobile homepage', async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	const results = await new AxeBuilder({ page }).analyze();
	const bad = results.violations.filter((v) =>
		['serious', 'critical'].includes(v.impact ?? ''),
	);
	expect(bad, JSON.stringify(bad, null, 2)).toEqual([]);
});

test('keyboard: tab reaches the calculate button and activates it', async ({
	page,
}) => {
	await page.goto('/');
	await page.getByLabel('X₁').fill('1');
	await page.getByLabel('Y₁').fill('2');
	await page.getByLabel('X₂').fill('5');
	await page.getByLabel('Y₂').fill('5');
	await page.getByLabel('Y₂').press('Tab');
	// Focus should now be on the Calculate Slope button (next tabbable).
	await expect(page.getByRole('button', { name: 'Calculate Slope' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.locator('#primary-slope')).toHaveText('3/4');
});

test('keyboard: FAQ accordion opens with Enter', async ({ page }) => {
	await page.goto('/');
	const first = page.locator('.faq-list details').first();
	const summary = first.locator('summary');
	await summary.scrollIntoViewIfNeeded();
	await summary.focus();
	await page.keyboard.press('Enter');
	await expect(first).toHaveAttribute('open', '');
});

test('skip link is present and targets main content', async ({ page }) => {
	await page.goto('/');
	const skip = page.locator('.skip-link');
	await expect(skip).toHaveAttribute('href', '#main');
	await skip.focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('#main')).toBeFocused();
});
