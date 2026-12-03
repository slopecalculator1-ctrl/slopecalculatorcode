/**
 * golf-slope-calculator.spec.ts — Golf Slope page behavior.
 * Page loads, both modes compute, slope-rating validation behaves,
 * no horizontal overflow at 390×844.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/golf-slope-calculator/');
	await expect(page.locator('#primary-result')).toBeVisible();
});

test('initial state shows the worked example with differential 11.3', async ({
	page,
}) => {
	await expect(page.locator('#primary-result')).toHaveText('11.3');
	await expect(page.locator('#result-grid')).toContainText('Above Average');
	await expect(page.locator('#result-grid')).toContainText('Score − Course rating');
	await expect(page.locator('#steps-list li')).toHaveCount(4);
});

test('course handicap mode: HI 18.2, slope 130, rating 72, par 72 gives 21', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Course Handicap' }).click();
	await expect(page.locator('#primary-result')).toHaveText('21');
	await expect(page.locator('#result-grid')).toContainText('20.94');
});

test('slope rating outside 55–155 shows an error', async ({ page }) => {
	await page.getByLabel('Slope rating (55–155)').first().fill('200');
	await page.getByRole('button', { name: 'Calculate' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('55 to 155');
});

test('a score below the course rating gives a negative differential', async ({
	page,
}) => {
	await page.getByLabel('Adjusted gross score').fill('68');
	await page.getByRole('button', { name: 'Calculate' }).click();
	// (68 − 72) × 113 / 130 = −3.4769… → −3.5 to one decimal (USGA rounding).
	await expect(page.locator('#primary-result')).toHaveText('-3.5');
});

test('no horizontal overflow at 390×844', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBe(0);
});
