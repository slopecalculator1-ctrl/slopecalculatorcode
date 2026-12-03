import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Regression test for the Phase 4 U+FFFD defect: nine translated page
 * JSONs shipped literal U+FFFD replacement characters (a 2-byte UTF-8
 * accented character whose bytes were destroyed upstream, e.g. pt
 * "inclina��ão" for "inclinação", es "intersecci��n" for
 * "intersección"), which rendered as �� on the live pages. No i18n
 * source file may contain U+FFFD.
 */
describe('i18n source files contain no U+FFFD', () => {
	const roots = ['src/i18n/pages', 'src/i18n/chrome', 'src/i18n/errors'];
	const files: string[] = [];
	for (const root of roots) {
		(function walk(dir: string) {
			for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
				const p = path.join(dir, entry.name);
				if (entry.isDirectory()) walk(p);
				else if (entry.name.endsWith('.json')) files.push(p);
			}
		})(root);
	}
	it(`scans ${files.length} JSON files`, () => {
		expect(files.length).toBeGreaterThan(500);
	});
	for (const file of files) {
		it(`${file} has no U+FFFD`, () => {
			const text = fs.readFileSync(file, 'utf8');
			expect(text).not.toContain('\uFFFD');
		});
	}
});
