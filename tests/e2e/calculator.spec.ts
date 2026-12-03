/**
 * calculator.spec.ts — homepage calculator behavior.
 * Modes, calculate/reset/example/copy, validation, edge cases,
 * graph drag <-> input sync (both directions), keyboard operation.
 */
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('#primary-slope')).toBeVisible();
});

test('initial state shows the worked example (2,3)-(6,11) with slope 2', async ({
	page,
}) => {
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.locator('#res-fraction')).toHaveText('2');
	await expect(page.locator('#res-classification')).toHaveText('Positive slope');
	await expect(page.locator('#res-rise')).toHaveText('8');
	await expect(page.locator('#res-run')).toHaveText('4');
	await expect(page.locator('#res-equation')).toHaveText('y = 2x − 1');
	await expect(page.locator('#res-percent')).toHaveText('200%');
	await expect(page.locator('#res-angle')).toHaveText('63.43°');
	// Steps are generated from the actual inputs.
	await expect(page.locator('#steps-list li')).toHaveCount(6);
	await expect(page.locator('#steps-list')).toContainText('(11 − 3)');
});

test('two-points mode: negative slope', async ({ page }) => {
	await page.getByLabel('X₁').fill('1');
	await page.getByLabel('Y₁').fill('5');
	await page.getByLabel('X₂').fill('4');
	await page.getByLabel('Y₂').fill('-1');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('-2');
	await expect(page.locator('#res-classification')).toHaveText('Negative slope');
});

test('two-points mode: fractional slope and decimals', async ({ page }) => {
	await page.getByLabel('X₁').fill('1');
	await page.getByLabel('Y₁').fill('2');
	await page.getByLabel('X₂').fill('5');
	await page.getByLabel('Y₂').fill('5');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('3/4');
	await expect(page.locator('#res-decimal')).toHaveText('0.75');
});

test('two-points mode: fraction inputs', async ({ page }) => {
	await page.getByLabel('X₁').fill('1/2');
	await page.getByLabel('Y₁').fill('0');
	await page.getByLabel('X₂').fill('3/2');
	await page.getByLabel('Y₂').fill('1');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('1');
});

test('horizontal line has slope 0', async ({ page }) => {
	await page.getByLabel('X₁').fill('2');
	await page.getByLabel('Y₁').fill('4');
	await page.getByLabel('X₂').fill('7');
	await page.getByLabel('Y₂').fill('4');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('0');
	await expect(page.locator('#res-classification')).toHaveText('Zero slope');
});

test('vertical line has undefined slope', async ({ page }) => {
	await page.getByLabel('X₁').fill('3');
	await page.getByLabel('Y₁').fill('1');
	await page.getByLabel('X₂').fill('3');
	await page.getByLabel('Y₂').fill('8');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('Undefined');
	await expect(page.locator('#res-equation')).toHaveText('x = 3');
	await expect(page.locator('#primary-note')).toContainText('vertical');
});

test('identical points show no unique line (not a vertical line)', async ({
	page,
}) => {
	await page.getByLabel('X₁').fill('2');
	await page.getByLabel('Y₁').fill('3');
	await page.getByLabel('X₂').fill('2');
	await page.getByLabel('Y₂').fill('3');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('No unique line');
	await expect(page.locator('#primary-note')).toContainText('identical');
});

test('invalid input shows a validation error and clears stale results', async ({
	page,
}) => {
	await page.getByLabel('X₁').fill('abc');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
	await expect(page.locator('#calc-error')).toContainText('valid numerical value');
	await expect(page.locator('#result-content')).toBeHidden();
});

test('empty input shows incomplete state, not a stale result', async ({ page }) => {
	await page.getByRole('button', { name: 'Reset', exact: true }).click();
	await expect(page.locator('#result-content')).toBeHidden();
	await expect(page.locator('#result-empty')).toBeVisible();
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
});

test('reset clears inputs and results', async ({ page }) => {
	await page.getByRole('button', { name: 'Reset', exact: true }).click();
	await expect(page.getByLabel('X₁')).toHaveValue('');
	await expect(page.locator('#result-content')).toBeHidden();
	await expect(page.locator('#steps-list li')).toHaveCount(0);
});

test('try an example loads (2,3)-(6,11) and calculates', async ({ page }) => {
	await page.getByRole('button', { name: 'Reset', exact: true }).click();
	await page.getByRole('button', { name: 'Try an Example' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.getByLabel('X₁')).toHaveValue('2');
});

test('worked-example card Try This Example populates the calculator', async ({
	page,
}) => {
	await page
		.locator('.example-card', { hasText: 'Example 2 — Negative slope' })
		.getByRole('button', { name: 'Try This Example' })
		.click();
	await expect(page.locator('#primary-slope')).toHaveText('-2');
});

test('equation mode: y = 2x + 1 gives slope 2', async ({ page }) => {
	await page.getByRole('tab', { name: 'Equation' }).click();
	await page.getByLabel('Linear equation').fill('y = 2x + 1');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.locator('#res-equation')).toHaveText('y = 2x + 1');
});

test('equation mode: standard form 2x + 4y = 12', async ({ page }) => {
	await page.getByRole('tab', { name: 'Equation' }).click();
	await page.getByLabel('Linear equation').fill('2x + 4y = 12');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('-1/2');
	await expect(page.locator('#res-equation')).toHaveText('y = −0.5x + 3');
});

test('equation mode: vertical line x = 4', async ({ page }) => {
	await page.getByRole('tab', { name: 'Equation' }).click();
	await page.getByLabel('Linear equation').fill('x = 4');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('Undefined');
});

test('equation mode: degenerate equation shows a validation error', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Equation' }).click();
	await page.getByLabel('Linear equation').fill('0x + 0y = 5');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#calc-error')).toBeVisible();
});

test('rise & run mode: rise 5, run 20 gives 25% and slope 1/4', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Rise & Run' }).click();
	await page.getByLabel('Rise (vertical change)').fill('5');
	await page.getByLabel('Run (horizontal change)').fill('20');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('1/4');
	await expect(page.locator('#res-percent')).toHaveText('25%');
});

test('rise & run mode: run 0 gives undefined slope', async ({ page }) => {
	await page.getByRole('tab', { name: 'Rise & Run' }).click();
	await page.getByLabel('Rise (vertical change)').fill('7');
	await page.getByLabel('Run (horizontal change)').fill('0');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('Undefined');
});

test('graph mode: hint is shown and points are draggable', async ({ page }) => {
	await page.getByRole('tab', { name: 'Graph' }).click();
	await expect(page.locator('#graph-mode-hint')).toBeVisible();
	const pointB = page.locator('#graph-container circle[data-point="1"]');
	await expect(pointB).toBeVisible();
	const box = await pointB.boundingBox();
	expect(box).not.toBeNull();
	// Drag point B one grid step to the right (scale-dependent; assert the
	// input value changes rather than an exact pixel outcome).
	await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
	await page.mouse.down();
	await page.mouse.move(box!.x + 80, box!.y, { steps: 8 });
	await page.mouse.up();
	const x2 = await page.getByLabel('X₂').inputValue();
	expect(Number(x2)).toBeGreaterThan(6);
	await expect(page.locator('#primary-slope')).not.toHaveText('2');
});

test('input change updates the graph point (inputs -> graph sync)', async ({
	page,
}) => {
	const pointB = page.locator('#graph-container circle[data-point="1"]');
	const before = await pointB.getAttribute('cx');
	await page.getByLabel('X₂').fill('10');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	const after = await pointB.getAttribute('cx');
	expect(after).not.toBe(before);
});

test('keyboard: arrow key moves the focused graph point', async ({ page }) => {
	const pointB = page.locator('#graph-container circle[data-point="1"]');
	await pointB.focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByLabel('X₂')).toHaveValue('7');
	// (11 − 3) / (7 − 2) = 8/5
	await expect(page.locator('#primary-slope')).toHaveText('8/5');
});

test('copy result copies a plain-text summary', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.getByRole('button', { name: 'Copy Result' }).click();
	await expect(page.locator('#copy-feedback')).toHaveText('Copied to clipboard.');
	const text = await page.evaluate(() => navigator.clipboard.readText());
	expect(text).toContain('Slope: 2');
	expect(text).toContain('Points: A (2, 3), B (6, 11)');
	expect(text).toContain('Equation: y = 2x − 1');
});

test('table mode: default rows give slope 2 and interval slopes', async ({
	page,
}) => {
	await page.getByRole('tab', { name: 'Table' }).click();
	await expect(page.locator('#primary-slope')).toHaveText('2');
	await expect(page.locator('#interval-slopes')).toContainText('Rows 1 → 2: slope 2');
	await expect(page.locator('#interval-slopes')).toContainText('Rows 2 → 3: slope 2');
});

test('table mode: editing a row updates the result', async ({ page }) => {
	await page.getByRole('tab', { name: 'Table' }).click();
	const yInputs = page.locator('#table-body input[type="text"]');
	// Third row Y (row 3, second column of the pair) — change 19 to 13.
	await yInputs.nth(5).fill('13');
	await page.getByRole('button', { name: 'Calculate Slope' }).click();
	// Selected pair is still rows 1-2, so the slope stays 2; intervals change.
	await expect(page.locator('#primary-slope')).toHaveText('2');
	// Rows 2 → 3 is now (6,11) → (10,13): slope (13−11)/(10−6) = 1/2.
	await expect(page.locator('#interval-slopes')).toContainText('Rows 2 → 3: slope 1/2');
});

test('table mode: add and remove rows', async ({ page }) => {
	await page.getByRole('tab', { name: 'Table' }).click();
	await page.getByRole('button', { name: 'Add row' }).click();
	await expect(page.locator('#table-body tr')).toHaveCount(4);
	await page
		.locator('#table-body tr')
		.last()
		.getByRole('button', { name: /Remove row/ })
		.click();
	await expect(page.locator('#table-body tr')).toHaveCount(3);
});

test('mode tabs are keyboard navigable with arrow keys', async ({ page }) => {
	await page.getByRole('tab', { name: 'Two Points' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('tab', { name: 'Equation' })).toHaveAttribute(
		'aria-selected',
		'true',
	);
	await expect(page.locator('#panel-equation')).toBeVisible();
});
