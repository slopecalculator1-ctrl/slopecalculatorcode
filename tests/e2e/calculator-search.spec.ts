/**
 * calculator-search.spec.ts — real-time search box on the homepage
 * Related Calculators grid and on the /calculators/ directory page.
 * Filters live as you type; empty groups hide; no-results message and
 * clear button behave; the box is usable by keyboard alone.
 */
import { test, expect } from '@playwright/test';

const HOME_SEARCH = '#calculator-search-related-calculators';
const DIRECTORY_SEARCH = '#calculator-search-directory-groups';

test.describe('homepage search', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/');
		await expect(page.locator(HOME_SEARCH)).toBeVisible();
	});

	test('shows all 27 cards and the full count before typing', async ({ page }) => {
		await expect(page.locator('.related-card:visible')).toHaveCount(27);
		await expect(page.locator('[data-search-status]')).toHaveText(
			'Showing 27 of 27 calculators',
		);
	});

	test('filters live: "ramp" leaves 2 cards and hides empty groups', async ({
		page,
	}) => {
		await page.fill(HOME_SEARCH, 'ramp');
		await expect(page.locator('.related-card:visible')).toHaveCount(2);
		await expect(
			page.locator('.related-card:visible .related-name').first(),
		).toContainText('Ramp Slope Calculator');
		await expect(page.locator('[data-search-status]')).toHaveText(
			'Showing 2 of 27 calculators',
		);
		// Only the groups holding a match stay visible.
		await expect(
			page.getByRole('heading', { name: 'Construction & Building', exact: true }),
		).toBeVisible();
		await expect(
			page.getByRole('heading', { name: 'Accessibility', exact: true }),
		).toBeVisible();
		await expect(
			page.getByRole('heading', { name: 'Conversions', exact: true }),
		).toBeHidden();
		await expect(
			page.getByRole('heading', { name: 'Data & Specialized', exact: true }),
		).toBeHidden();
	});

	test('matching is case-insensitive and matches descriptions', async ({ page }) => {
		await page.fill(HOME_SEARCH, 'GOLF');
		await expect(page.locator('.related-card:visible')).toHaveCount(1);
		await expect(
			page.locator('.related-card:visible .related-name'),
		).toContainText('Golf Slope Calculator');
	});

	test('no-results message appears and the clear button restores everything', async ({
		page,
	}) => {
		await page.fill(HOME_SEARCH, 'zzz');
		await expect(page.locator('.related-card:visible')).toHaveCount(0);
		await expect(page.locator('[data-search-no-results]')).toBeVisible();
		await expect(page.locator('[data-search-no-results]')).toContainText('zzz');
		await expect(page.locator('[data-search-status]')).toHaveText(
			'Showing 0 of 27 calculators',
		);
		await page.locator('[data-search-clear]').click();
		await expect(page.locator('.related-card:visible')).toHaveCount(27);
		await expect(page.locator('[data-search-no-results]')).toBeHidden();
		await expect(page.locator(HOME_SEARCH)).toBeFocused();
	});

	test('keyboard-only: typing filters without any clicks', async ({ page }) => {
		await page.locator(HOME_SEARCH).click();
		await page.keyboard.type('degrees');
		// Slope to Degrees (name) + Slope Conversion (description).
		await expect(page.locator('.related-card:visible')).toHaveCount(2);
		await expect(
			page.locator('.related-card:visible .related-name').first(),
		).toContainText('Slope to Degrees Calculator');
	});
});

test.describe('directory search', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/calculators/');
		await expect(page.locator(DIRECTORY_SEARCH)).toBeVisible();
	});

	test('filters the 36 entries live and hides empty groups', async ({ page }) => {
		await expect(page.locator('.directory-list li:visible')).toHaveCount(36);
		await page.fill(DIRECTORY_SEARCH, 'ramp');
		await expect(page.locator('.directory-list li:visible')).toHaveCount(2);
		await expect(page.locator('[data-search-status]')).toHaveText(
			'Showing 2 of 36 calculators',
		);
		await expect(
			page.getByRole('heading', { name: 'Construction & Building', exact: true }),
		).toBeVisible();
		await expect(
			page.getByRole('heading', { name: 'Conversions', exact: true }),
		).toBeHidden();
	});

	test('no-results message and clear work on the directory page', async ({
		page,
	}) => {
		await page.fill(DIRECTORY_SEARCH, 'zzz');
		await expect(page.locator('.directory-list li:visible')).toHaveCount(0);
		await expect(page.locator('[data-search-no-results]')).toBeVisible();
		await page.locator('[data-search-clear]').click();
		await expect(page.locator('.directory-list li:visible')).toHaveCount(36);
	});
});

test.describe('search screenshots', () => {
	test('homepage search box and a filtered grid, desktop', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');
		await page.locator('#related-calculators').scrollIntoViewIfNeeded();
		await page.screenshot({
			path: 'tests/e2e/screenshots/calculator-search-homepage-1440x900.png',
		});
		await page.fill(HOME_SEARCH, 'ramp');
		await page.screenshot({
			path: 'tests/e2e/screenshots/calculator-search-ramp-1440x900.png',
		});
	});

	test('directory search box, desktop', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/calculators/');
		await page.locator(DIRECTORY_SEARCH).scrollIntoViewIfNeeded();
		await page.screenshot({
			path: 'tests/e2e/screenshots/calculator-search-directory-1440x900.png',
		});
	});
});
