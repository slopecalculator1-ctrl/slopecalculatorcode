/**
 * dump-calc-strings.mjs — print (or write) a calculator lib module's
 * EN_STRINGS as JSON, so a worker pastes it into a page's en.json
 * `calculator` key verbatim instead of hand-copying strings.
 *
 * Usage:
 *   node --experimental-strip-types scripts/dump-calc-strings.mjs slopePercentage
 *   node --experimental-strip-types scripts/dump-calc-strings.mjs slopePercentage --out /tmp/percent.json
 *
 * The --experimental-strip-types flag is required: the lib is
 * TypeScript, and its imports use `.js` specifiers that resolve to
 * `.ts` files (handled by ./ts-resolve-hooks.mjs, registered below).
 * The module is imported for its EN_STRINGS export only; importing
 * it does not touch the DOM (init functions run only when called).
 */
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
register(pathToFileURL(path.join(HERE, 'ts-resolve-hooks.mjs')));

const [moduleName, ...rest] = process.argv.slice(2);
if (!moduleName || moduleName.startsWith('-')) {
	console.error(
		'Usage: node --experimental-strip-types scripts/dump-calc-strings.mjs <module> [--out <file>]\n' +
			'  <module> is a file in src/lib/calculators/ without the .ts extension, e.g. slopePercentage',
	);
	process.exit(2);
}

const outFlag = rest.indexOf('--out');
const outPath = outFlag >= 0 ? rest[outFlag + 1] : null;
if (outFlag >= 0 && !outPath) {
	console.error('Error: --out needs a file path.');
	process.exit(2);
}

const modulePath = path.join(HERE, '..', 'src', 'lib', 'calculators', `${moduleName}.ts`);
if (!fs.existsSync(modulePath)) {
	console.error(`Error: no such calculator lib: ${modulePath}`);
	process.exit(2);
}

const mod = await import(pathToFileURL(modulePath).href);
if (!mod.EN_STRINGS || typeof mod.EN_STRINGS !== 'object') {
	console.error(`Error: ${moduleName}.ts does not export EN_STRINGS.`);
	process.exit(2);
}

const json = JSON.stringify(mod.EN_STRINGS, null, '\t');
if (outPath) {
	fs.writeFileSync(outPath, json + '\n', 'utf8');
	console.error(`Wrote ${outPath}`);
} else {
	console.log(json);
}
