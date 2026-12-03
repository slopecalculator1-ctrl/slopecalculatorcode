/**
 * responsive.spec.ts — rendered screenshots + layout checks at the 10
 * approved viewports (Prompt 01 §18). No horizontal overflow anywhere;
 * above-the-fold elements visible at 1366×768; mobile order per §17.
 */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SHOTS = path.join(
	path.dirname(fileURLToPath(import.meta.url)),
	'screenshots',
);
fs.mkdirSync(SHOTS, { recursive: true });

const VIEWPORTS = [
	{ name: '1920x1080', width: 1920, height: 1080 },
	{ name: '1440x900', width: 1440, height: 900 },
	{ name: '1366x768', width: 1366, height: 768 },
	{ name: '1280x720', width: 1280, height: 720 },
	{ name: '1024x768', width: 1024, height: 768 },
	{ name: '768x1024', width: 768, height: 1024 },
	{ name: '430x932', width: 430, height: 932 },
	{ name: '390x844', width: 390, height: 844 },
	{ name: '375x667', width: 375, height: 667 },
	{ name: '360x640', width: 360, height: 640 },
];

for (const vp of VIEWPORTS) {
	test(`viewport ${vp.name}: no horizontal overflow, screenshot`, async ({
		page,
	}) => {
		await page.setViewportSize({ width: vp.width, height: vp.height });
		await page.goto('/');
		await expect(page.locator('#primary-slope')).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow).toBeLessThanOrEqual(1);
		await page.screenshot({
			path: path.join(SHOTS, `homepage-${vp.name}.png`),
		});
	});
}

test('above the fold at 1366x768: header, H1, tabs, inputs, button, result visible', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1366, height: 768 });
	await page.goto('/');
	const selectors = [
		'.site-header',
		'h1',
		'#mode-tabs',
		'#x1',
		'#calculate-btn',
		'#primary-slope',
	];
	for (const sel of selectors) {
		const box = await page.locator(sel).first().boundingBox();
		expect(box, `${sel} should have a bounding box`).not.toBeNull();
		expect(
			box!.y + box!.height,
			`${sel} bottom (${Math.round(box!.y + box!.height)}) should be within 768px viewport`,
		).toBeLessThanOrEqual(768);
	}
	await page.screenshot({
		path: path.join(SHOTS, 'homepage-1366x768-above-fold.png'),
	});
});

test('full-page desktop screenshot at 1440x900', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/');
	await page.screenshot({
		path: path.join(SHOTS, 'homepage-1440x900-full-page.png'),
		fullPage: true,
	});
});

test('mobile order at 390x844: inputs, button, result before graph and content', async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	const order = await page.evaluate(() => {
		const ids = ['#x1', '#calculate-btn', '#primary-slope', '#graph-details', '#steps-section', '#what-is-a-slope-calculator', '#faq'];
		return ids.map((id) => {
			const el = document.querySelector(id);
			if (!el) return -1;
			return el.getBoundingClientRect().top + window.scrollY;
		});
	});
	for (let i = 1; i < order.length; i++) {
		expect(order[i], `element ${i} should come after element ${i - 1}`).toBeGreaterThan(order[i - 1]);
	}
});

test('mode screenshots at 1440x900', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/');
	const modes: Array<{ tab: string; file: string }> = [
		{ tab: 'Two Points', file: 'mode-two-points-1440x900.png' },
		{ tab: 'Equation', file: 'mode-equation-1440x900.png' },
		{ tab: 'Rise & Run', file: 'mode-rise-run-1440x900.png' },
		{ tab: 'Graph', file: 'mode-graph-1440x900.png' },
		{ tab: 'Table', file: 'mode-table-1440x900.png' },
	];
	for (const m of modes) {
		await page.getByRole('tab', { name: m.tab }).click();
		await page
			.locator('#slope-calculator')
			.screenshot({ path: path.join(SHOTS, m.file) });
	}
});

test('interactive graph demonstration: before and after dragging a point', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/');
	const graph = page.locator('#graph-container');
	await graph.screenshot({ path: path.join(SHOTS, 'graph-before-drag.png') });
	const pointB = page.locator('#graph-container circle[data-point="1"]');
	const box = await pointB.boundingBox();
	await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
	await page.mouse.down();
	await page.mouse.move(box!.x + 90, box!.y - 30, { steps: 10 });
	await page.mouse.up();
	await expect(page.locator('#primary-slope')).not.toHaveText('2');
	await graph.screenshot({ path: path.join(SHOTS, 'graph-after-drag.png') });
	await page
		.locator('#slope-calculator')
		.screenshot({ path: path.join(SHOTS, 'graph-demo-calculator-after-drag.png') });
});
