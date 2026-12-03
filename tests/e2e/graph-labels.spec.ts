/**
 * graph-labels.spec.ts — regression tests for the pre-deploy graph fixes.
 *
 * Defect 1 (label overlaps): on the linear-regression, NumPy and slope
 * conversion pages the best-fit / slope label landed exactly on a point
 * label when the points were collinear or close together; on pipe/ramp
 * the Run label landed on an x tick label. No graph text label may
 * overlap another text label or a point marker by more than 2px.
 *
 * Defect 2 (zoomed axes): pipe/ramp auto-fit used a scale floor of
 * 8 px/unit, so the points were off-screen (x-axis 200–260 / 80–140).
 * Both point markers must sit inside the graph viewport.
 */
import { test, expect } from '@playwright/test';

const PAGES = [
	'linear-regression-calculator',
	'numpy-slope-calculator',
	'slope-conversion-calculator',
	'pipe-slope-calculator',
	'ramp-slope-calculator',
	'slope-to-degrees-calculator',
] as const;

async function graphLabelOverlaps(page: import('@playwright/test').Page) {
	return page.evaluate(() => {
		const svg = document.querySelector('#graph-container svg');
		if (!svg) return ['no graph svg'];
		const texts = [...svg.querySelectorAll('text')].map((t) => {
			const r = t.getBoundingClientRect();
			return {
				text: t.textContent ?? '',
				x: r.x,
				y: r.y,
				w: r.width,
				h: r.height,
			};
		});
		const circles = [...svg.querySelectorAll('circle')].map((c) => {
			const r = c.getBoundingClientRect();
			return { x: r.x, y: r.y, w: r.width, h: r.height };
		});
		const hits: string[] = [];
		for (const t of texts) {
			for (const c of circles) {
				const ox = Math.min(t.x + t.w, c.x + c.w) - Math.max(t.x, c.x);
				const oy = Math.min(t.y + t.h, c.y + c.h) - Math.max(t.y, c.y);
				if (ox > 2 && oy > 2) {
					hits.push(
						`"${t.text}" overlaps a point marker (${ox.toFixed(1)}x${oy.toFixed(1)}px)`,
					);
				}
			}
		}
		for (let i = 0; i < texts.length; i++) {
			for (let j = i + 1; j < texts.length; j++) {
				const a = texts[i];
				const b = texts[j];
				const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
				const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
				if (ox > 2 && oy > 2) {
					hits.push(
						`"${a.text}" <-> "${b.text}" (${ox.toFixed(1)}x${oy.toFixed(1)}px)`,
					);
				}
			}
		}
		return hits;
	});
}

test.describe('graph labels do not overlap', () => {
	for (const slug of PAGES) {
		test(`${slug}: no label overlaps`, async ({ page }) => {
			await page.setViewportSize({ width: 1440, height: 900 });
			await page.goto(`/${slug}/`);
			await expect(page.locator('#graph-container svg')).toBeVisible();
			await page.waitForTimeout(300);
			expect(await graphLabelOverlaps(page)).toEqual([]);
		});
	}
});

test.describe('pipe/ramp auto-fit shows both points', () => {
	for (const slug of ['pipe-slope-calculator', 'ramp-slope-calculator'] as const) {
		test(`${slug}: both points inside the graph`, async ({ page }) => {
			await page.setViewportSize({ width: 1440, height: 900 });
			await page.goto(`/${slug}/`);
			await expect(page.locator('#graph-container svg')).toBeVisible();
			const inside = await page.evaluate(() => {
				const svg = document.querySelector('#graph-container svg');
				if (!svg) return false;
				const sr = svg.getBoundingClientRect();
				return [...svg.querySelectorAll('circle[data-point]')].every(
					(c) => {
						const r = c.getBoundingClientRect();
						return (
							r.x >= sr.x &&
							r.x + r.width <= sr.x + sr.width &&
							r.y >= sr.y &&
							r.y + r.height <= sr.y + sr.height
						);
					},
				);
			});
			expect(inside).toBe(true);
		});
	}
});

/**
 * Defect 3 (wide-span auto-fit): dualLineGraph, equationGraph,
 * percentGraph and tableGraph used the same scale floor of 8 px/unit
 * as pipe/ramp did, so a wide-span input cropped both ends — the
 * x-axis showed only an ~80-unit window (e.g. 200–260 for a 480
 * span) and the far point sat off-screen. The floor is removed, so
 * the axis must reach at least the far point's x and every point
 * circle must sit inside the SVG. The max x tick is measured from
 * the tick row (numeric texts sharing the most common y).
 */
async function measureWideSpan(
	page: import('@playwright/test').Page,
	container: string,
) {
	return page.evaluate((sel) => {
		const svg = document.querySelector(sel);
		if (!svg)
			return { maxTick: null as number | null, circlesOutside: ['no svg'] };
		const sr = svg.getBoundingClientRect();
		const nums = [...svg.querySelectorAll('text')]
			.map((t) => ({
				text: (t.textContent ?? '').trim(),
				y: Math.round(t.getBoundingClientRect().y),
			}))
			.filter((t) => /^-?\d+(\.\d+)?$/.test(t.text));
		const byY = new Map<number, number[]>();
		for (const n of nums) {
			const v = Number(n.text);
			byY.set(n.y, [...(byY.get(n.y) ?? []), v]);
		}
		let maxTick: number | null = null;
		for (const vals of byY.values()) {
			if (vals.length >= 2) {
				const m = Math.max(...vals);
				if (maxTick === null || m > maxTick) maxTick = m;
			}
		}
		const circlesOutside: string[] = [];
		[...svg.querySelectorAll('circle')].forEach((c, i) => {
			const r = c.getBoundingClientRect();
			if (
				r.x < sr.x - 1 ||
				r.x + r.width > sr.x + sr.width + 1 ||
				r.y < sr.y - 1 ||
				r.y + r.height > sr.y + sr.height + 1
			) {
				circlesOutside.push(`circle#${i} outside the graph`);
			}
		});
		return { maxTick, circlesOutside };
	}, container);
}

async function checkWideSpan(
	page: import('@playwright/test').Page,
	slug: string,
	farX: number,
	container = '#graph-container svg',
) {
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(page.locator(container)).toBeVisible();
	await page.waitForTimeout(300);
	const m = await measureWideSpan(page, container);
	expect(m.maxTick, `${slug}: no x tick row found`).not.toBeNull();
	expect(m.maxTick as number, `${slug}: max x tick`).toBeGreaterThanOrEqual(
		farX,
	);
	expect(m.circlesOutside, `${slug}: circles outside svg`).toEqual([]);
}

test.describe('wide-span auto-fit shows all points', () => {
	test('line-equation: (0,0)-(480,10)', async ({ page }) => {
		await page.goto('/line-equation-calculator/');
		await page.locator('#el-x1').fill('0');
		await page.locator('#el-y1').fill('0');
		await page.locator('#el-x2').fill('480');
		await page.locator('#el-y2').fill('10');
		await page.getByRole('button', { name: 'Calculate' }).click();
		await checkWideSpan(page, 'line-equation', 480, '#el-graph-container svg');
	});

	test('point-slope two-points: (0,0)-(480,10)', async ({ page }) => {
		await page.goto('/point-slope-form-calculator/');
		await page.getByRole('tab', { name: 'Two Points' }).click();
		await page.locator('#ps-tp-x1').fill('0');
		await page.locator('#ps-tp-y1').fill('0');
		await page.locator('#ps-tp-x2').fill('480');
		await page.locator('#ps-tp-y2').fill('10');
		await page.getByRole('button', { name: 'Calculate' }).click();
		await checkWideSpan(
			page,
			'point-slope-two-points',
			480,
			'#ps-graph-container svg',
		);
	});

	test('intercept-form two-points: (0,0)-(480,10)', async ({ page }) => {
		await page.goto('/slope-intercept-form-calculator/');
		await page.getByRole('tab', { name: 'Two Points' }).click();
		await page.locator('#if-x1').fill('0');
		await page.locator('#if-y1').fill('0');
		await page.locator('#if-x2').fill('480');
		await page.locator('#if-y2').fill('10');
		await page.getByRole('button', { name: 'Calculate' }).click();
		await checkWideSpan(
			page,
			'intercept-two-points',
			480,
			'#if-graph-container svg',
		);
	});

	test('table-slope: (0,0),(240,5),(480,10)', async ({ page }) => {
		await page.goto('/table-slope-calculator/');
		await page.getByLabel('Row 1 X value').fill('0');
		await page.getByLabel('Row 1 Y value').fill('0');
		await page.getByLabel('Row 2 X value').fill('240');
		await page.getByLabel('Row 2 Y value').fill('5');
		await page.getByLabel('Row 3 X value').fill('480');
		await page.getByLabel('Row 3 Y value').fill('10');
		await checkWideSpan(page, 'table-slope', 480);
	});

	test('slope-percentage: rise 10, run 480', async ({ page }) => {
		await page.goto('/slope-percentage-calculator/');
		await page.getByLabel('Rise (vertical change)').fill('10');
		await page.getByLabel('Run (horizontal change)').fill('480');
		await page.getByRole('button', { name: 'Calculate Percentage' }).click();
		await checkWideSpan(page, 'slope-percentage', 480);
	});

	test('qgis two-point default: run 200', async ({ page }) => {
		await page.goto('/qgis-slope-calculator/');
		await checkWideSpan(
			page,
			'qgis-two-point',
			200,
			'#graph-container-triangle svg',
		);
	});

	test('qgis profile default: run 2000', async ({ page }) => {
		await page.goto('/qgis-slope-calculator/');
		await page.getByRole('tab', { name: 'Terrain Profile' }).click();
		await checkWideSpan(
			page,
			'qgis-profile',
			2000,
			'#graph-container-triangle svg',
		);
	});

	test('desmos perpendicular: point (480,10)', async ({ page }) => {
		await page.goto('/desmos-slope-calculator/');
		await page.getByRole('tab', { name: 'Parallel & Perpendicular' }).click();
		await page.getByLabel('Perpendicular to the given line').check();
		await page.locator('#pp-equation-input').fill('y = 3x + 1');
		await page.locator('#px-input').fill('480');
		await page.locator('#py-input').fill('10');
		await page.getByRole('button', { name: 'Calculate Slope' }).click();
		await checkWideSpan(
			page,
			'desmos-perpendicular',
			480,
			'#graph-container-dual svg',
		);
	});
});
