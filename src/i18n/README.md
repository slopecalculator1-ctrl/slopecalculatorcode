# CalculatorSlope i18n — contract for later workers (Phase 1)

This directory holds all shared i18n plumbing plus the one worked
example: the Slope Percentage Calculator. **Do not translate any other
locale yet, and do not touch any other page's content** — the per-page
/ per-locale work follows this contract.

## File layout

```
src/i18n/
  locales.ts            18 locales (LocaleInfo: code, name, dir, ogLocale, htmlLang)
  content.ts            PageContent + ChromeContent schemas (TypeScript source of truth)
  pages.ts              PAGE_SLUGS, getPageContent(), pageHasLocale(), localizePath()
  chrome.ts             getChrome() — header/footer/layout strings per locale
  errors.ts             getErrors() / EN_ERRORS — shared math error catalogue
                        (Vite-only: import.meta.glob; see "Shared math errors")
  errorMessages.ts      Node-safe pure helpers: resolveMathError etc. (no glob,
                        no JSON imports — calculator libs import from here)
  README.md             this file
  chrome/<locale>.json  one file per locale (en.json exists; others land later)
  errors/<locale>.json  one file per locale (en.json exists; others land later)
  pages/<slug>/<locale>.json
                        one file per page per locale. "" (homepage) lives in
                        pages/home/<locale>.json. EN files exist for the
                        converted pages (home, calculators,
                        slope-percentage-calculator, line-equation-calculator,
                        point-slope-form-calculator,
                        slope-intercept-form-calculator); the rest follow.
src/components/i18n/
  PageRenderer.astro    renders a full page from PageContent + chrome + locale
src/components/calculators/SlopePercentageCalculator.astro
                        takes a `strings` prop (defaults to EN_STRINGS)
src/lib/calculators/slopePercentage.ts
                        exports EN_STRINGS + compute*(..., strings = EN_STRINGS)
src/lib/graphing/percentGraph.ts
                        createPercentGraph(container, callbacks, labels?)
scripts/dump-calc-strings.mjs
                        dumps a lib module's EN_STRINGS as JSON (see below)
scripts/ts-resolve-hooks.mjs
                        resolve hook the dump script needs (Node .js -> .ts)
```

## The golden rules

1. **NO English fallback on non-English pages.** `getPageContent(slug,
   locale)` returns `undefined` when that locale's JSON does not exist,
   and `src/pages/[locale]/[page].astro` + `[locale]/index.astro` only
   emit `(locale, page)` pairs where the JSON exists. A locale path is
   only ever generated from its own real translation. (Chrome strings
   are the one exception: `getChrome()` falls back to EN when a locale
   file is missing, so layout furniture can never break a build.)
2. **Trust pages stay English forever:** About, Contact, Editorial
   Policy, Privacy, Terms. They are not in `PAGE_SLUGS`, get no
   hreflang, no `og:locale`, and their header/footer hrefs are never
   locale-prefixed.
3. **Never translate:** brand `CalculatorSlope`, author `James Smith`,
   `support@calculatorslope.com`, URLs / hrefs / slugs, numbers,
   formulas (except words inside `\text{...}`), and the year **2027**
   in titles/metas. Never invent author credentials, ratings, counts
   or awards. Never claim native review.
4. **Never change calculator math, worked examples, or results.**
   Translating a page means translating its words, not its numbers.
5. **Do not weaken or delete tests to make them pass.**

## PAGE_SLUGS (29 slugs, not 30)

`""` (homepage) + 27 sub-calculator slugs + `"calculators"` (directory).
The Phase 1 brief said "28 calculator slugs"; the site actually has 27
sub-calculator pages — the 28th calculator is the homepage itself. The
list in `src/i18n/pages.ts` is the true list; do not add slugs by hand
without a matching published page.

## Page JSON schema (`PageContent`)

```jsonc
{
  "slug": "slope-percentage-calculator",   // "" for the homepage; must match its directory
  "title": "Slope Percentage Calculator – Convert Slope to Percent 2027",
  "description": "Convert a slope to a percentage ... Exact fractions.",
  "h1": "Slope Percentage Calculator",
  "lead": "The **Slope Percentage Calculator** converts ...",
  "calculator": { "ui": { "...": "..." }, "templates": { "...": "..." } },
  "sections": [
    {
      "id": "what-is-slope-percentage",
      "h2": "What Is a Slope Percentage?",
      "blocks": [
        { "type": "visual", "src": "/images/...svg", "alt": "...", "caption": "...", "width": 480, "height": 300 },
        { "type": "p", "text": "A slope percentage expresses ..." },
        { "type": "formula", "tex": "\\text{Slope \\%} = \\frac{\\text{Rise}}{\\text{Run}} \\times 100" },
        { "type": "table", "headers": ["Symbol", "Meaning"], "rows": [["<em>Slope %</em>", "Slope percentage"]] },
        { "type": "h3", "text": "From Rise and Run" },
        { "type": "list", "items": ["First item", "Second item"] },
        { "type": "steps", "items": ["Step one", "Step two"] },
        { "type": "example", "title": "Example 1 — Rise 5, run 20",
          "given": "Given: rise = 5 and run = 20.",
          "steps": ["Substitute into the formula: Slope % = (5 / 20) × 100."],
          "answer": "Answer: 25%. The decimal slope is 0.25.",
          "mode": "rise-run", "values": { "rise": "5", "run": "20" } },
        { "type": "related", "items": [
          { "name": "Slope to Degrees Calculator", "href": "/slope-to-degrees-calculator/",
            "description": "convert a slope to an angle in degrees, or an angle to a slope." } ] },
        { "type": "search" },
        { "type": "typeGrid", "cards": [
          { "src": "/images/positive-slope.svg", "alt": "Positive slope", "width": 320, "height": 200,
            "heading": "Positive Slope", "text": "The line rises from left to right." } ] },
        { "type": "relatedGroups" },
        { "type": "html", "html": "<p>...</p>" }
      ]
    }
  ],
  "leadInReading": true,   // H1 + lead + introBlocks render inside <div class="reading"> (directory)
  "introBlocks": [ { "type": "visual", "...": "..." }, { "type": "p", "text": "..." }, { "type": "search" } ],
  "webAppName": "Slope Calculator",   // WebApplication name; defaults to the H1
  "includeWebSite": true,  // only the homepage emits a WebSite JSON-LD block
  "relatedGroupsStyle": "list",   // "cards" (default) or "list" (the directory)
  "faqs": { "heading": "Frequently Asked Questions",
            "items": [{ "question": "...", "answer": "..." }] },
  "howto": { "name": "How to Use the Slope Percentage Calculator",
             "steps": [{ "name": "From Rise and Run", "text": "..." }] },
  "tryIt": "Try This Example",
  "breadcrumbs": [{ "label": "Home", "href": "/" }, { "label": "Slope Percentage Calculator" }],
  "authorNote": "<strong>Author: James Smith</strong><br />\nMathematical content ... <a href=\"/editorial-policy/\">editorial standards</a>: ...",
  "relatedGroups": [ { "heading": "Core Math", "entries": [ { "name": "...", "href": "/.../", "description": "..." } ] } ],
  "search": { "label": "...", "placeholder": "...", "clearLabel": "...",
              "countTemplate": "Showing {shown} of {total} calculators",
              "noResultsTemplate": "No calculators match “{query}”. Try a different search.",
              "targetId": "directory-groups" }
}
```

Notes on the schema:

- `calculator` is optional: pages with no calculator (e.g. the
  `/calculators/` directory) omit it. When it is present, PageRenderer
  requires a component mapped for the slug (see below) and throws at
  build time otherwise.
- `faqs` and `howto` are optional: a page without FAQs emits no
  FAQPage JSON-LD and no FAQ section; same for HowTo. The directory
  has neither.
- `leadInReading` (default false) puts the H1 + lead + `introBlocks`
  inside `<div class="reading">` (the directory does this); otherwise
  the H1 + lead sit outside and `introBlocks`, when present, render
  in their own reading div. `introBlocks` supports `p`, `lead`,
  `visual`, `search` and `html` blocks only. A leading `lead` block
  is a second lead paragraph and renders as a bare
  `<p class="lead">` directly after the lead instead of inside the
  reading div.
- `relatedGroups` is used by the homepage / directory style pages;
  most calculator pages instead carry a `related` block inside a
  section. It renders in two ways: page-level (after the sections,
  in `relatedGroupsStyle` — `"cards"` renders one content-section
  per group with an h2 + RelatedCalculators, `"list"` renders the
  directory's `<ul class="directory-list">` inside a
  `<div id="<search.targetId>">`) or in place, when a section (or
  the intro blocks) contains a `{ "type": "relatedGroups" }` block —
  the homepage does this, rendering each group as
  `<div class="related-group">` with an h3 + RelatedCalculators
  `titleTag="h4"`. A page-level rendering is suppressed when an
  inline `relatedGroups` block exists. Directory entries may carry
  a `sameIntent` field (which tool page serves this entry) — it is
  data only and is never rendered.
- `search` is optional. When present, PageRenderer renders a
  `CalculatorSearch` box after the lead — unless a section or the
  intro blocks contain a `{ "type": "search" }` block, which renders
  the box in place instead (homepage: inside the related-calculators
  section; directory: inside the intro reading block) and suppresses
  the after-lead box. Page-level `search` fields fall back to
  `chrome.search` per field when omitted.
- `webAppName` overrides the WebApplication JSON-LD name (default:
  the H1). `includeWebSite` (default false) adds the WebSite JSON-LD
  block — only the homepage sets it.
- **Text markup:** `p`, `list`, `steps`, `h3`, table cells, example
  `given`/`steps`/`answer` and `lead` use `**...**` markers for bold
  (rendered as `<strong>`) and may contain raw `<a href="...">` HTML.
  FAQ answers and `authorNote` are raw HTML rendered via `set:html`.
- **Block order within a section:** blocks render in JSON order.
  Consecutive reading blocks (`p`, `list`, `steps`, `formula`,
  `table`, `visual`, `h3`, `search`, `typeGrid`, `html`) share one
  `<div class="reading">`; consecutive `example` blocks share one
  `<div class="example-list">`; `related` and `relatedGroups` blocks
  render in place. The section h2 opens the first reading div, or
  its own reading div when a section starts with (or has no) reading
  blocks. This matters for the homepage: its related-calculators
  section is `[p, search, relatedGroups, p]` and the closing
  "Browse all…" paragraph renders after the groups, exactly as the
  hand-written page had it.
- **`typeGrid`:** the homepage's Types of Slope grid — 4 cards, each
  with an SVG `src`/`alt`, 320×200, a heading and text. Rendered as
  `<div class="type-grid">` with `<article class="type-card">` per
  card, exactly as the hand-written homepage did.
- **Example `values`:** keys become `data-*` attributes on the "Try
  This Example" button. Known keys: `rise`, `run`, `value`, `num`,
  `den`, `percent`, `x1`, `y1`, `x2`, `y2`. Any further data-*
  attribute the button needs goes in the example's optional `attrs`
  map, keyed WITHOUT the `data-` prefix (e.g. `slope` ->
  `data-slope`); `attrs` must not repeat a `values` key. `data-mode`
  is always emitted (the button's mode); the homepage calculator's
  document click handler reads `dataset.mode ?? 'rise-run'`.
  Buttons that use a page-specific trigger attribute instead of
  `data-try-example` (or no trigger at all) cannot be expressed as
  typed examples — those pages keep an `html` block (see Phase 2.5).
- **Formulas:** KaTeX via the existing `Formula` component. Translate
  ONLY the words inside `\text{...}`; never touch symbols, `\frac`,
  `\times`, numbers, or `%`.
- **Related `href`s** are unprefixed EN paths in JSON; the renderer
  locale-prefixes them on non-EN pages.

## Chrome JSON schema (`ChromeContent`)

`src/i18n/chrome/<locale>.json` — see `chrome/en.json` (the only one
that exists). `nav` labels drive the header; `footer` drives the
footer. `backToTop` / `skipLink` are the back-to-top aria-label and
skip-link text. `search` holds the default CalculatorSearch strings;
a page's own `search` wins when present.

**Nav (Phase 2A):** `navGroups` (7 groups, 37 links) mirrors
`src/config/navigation.ts`'s `CALCULATOR_GROUPS` exactly — same
group names, same link labels, same hrefs (including same-intent
links to `/` and `/#types-of-slope`); `footerCalculators` (6 groups,
28 links) mirrors `FOOTER_CALCULATORS`, `footerCompany` (3 links)
mirrors `FOOTER_COMPANY`, `footerLegal` (2 links) mirrors
`FOOTER_LEGAL`. `Header.astro` / `Footer.astro` render from
`navigation.ts` on EN pages (EN output unchanged) and from the
chrome data on non-EN translated pages (`isTranslated && locale !==
'en'`); `navigation.ts` labels are never edited. The language
switcher already exists in `Header.astro` (absolute URLs, by design
— see below) and needs no further wiring.

## Calculator strings: how they work

Each calculator lib (`src/lib/calculators/<name>.ts`) owns its strings:

- `export const EN_STRINGS: { ui, templates }` — `ui` is static labels
  (no placeholders); `templates` is strings with `{placeholder}`
  markers, filled from structured data by the lib.
- `compute*()` functions and the `init*()` DOM-wiring function take
  `strings = EN_STRINGS` as an **optional last parameter**. Existing
  callers pass nothing and get byte-identical English output.
- The component (`src/components/calculators/<Name>.astro`) takes a
  `strings` prop (default `EN_STRINGS`), renders static labels from
  it, and passes it to `init*()` from a plain module script that reads
  the prop from a `<script type="application/json">` block. Do NOT use
  `define:vars` for this: Astro inlines `define:vars` scripts verbatim
  inside an IIFE, so the `import` inside one is a syntax error and the
  calculator never initialises (this broke the Slope Percentage
  calculator in Phase 1 until it was caught by Playwright).
- The graphing module takes its labels from the same strings object
  (`percentGraph.ts`: `createPercentGraph(container, callbacks,
  labels?)` — all label fields optional, defaulting to the English
  strings, so other callers such as QGIS are unaffected).

**To fill a page's `calculator` key, never hand-copy.** Run:

```sh
node --experimental-strip-types scripts/dump-calc-strings.mjs <module> [--out <file>]
# e.g. slopePercentage -> src/lib/calculators/slopePercentage.ts
```

and paste the output verbatim into the page JSON. (The flag is
required: the lib is TypeScript and its `.js` import specifiers are
resolved to `.ts` files by `scripts/ts-resolve-hooks.mjs`.)

**Placeholder rules:** `{rise}`, `{run}`, `{slope}`, `{percent}`,
`{percentDisplay}`, `{decimal}` etc. are filled by name — never
rename, delete, or duplicate one, and never move a placeholder into
a sentence where its value stops making sense. `{percent}` is the
bare number (`25`); `{percentDisplay}` is the formatted value
(`25%`, or `≈ 33.33%` when inexact). Numbers inside templates are
values, not words — leave them alone.

**Known gap — closed for the homepage, open for the other 27:**
input-parse error messages from the shared `src/lib/math` are now
localised through the shared-errors catalogue (see "Shared math
errors" below) and wired into the homepage calculator. The other 27
calculators still render `parsed.error.message` directly — each one
needs the wiring steps in that section; do not work around it per
page.

## Shared math errors (`src/i18n/errors/`)

User-facing messages produced by the shared math library
(`src/lib/math/*`) are localised through one catalogue — never by
translating strings inside the math modules. The homepage calculator
is wired; the other 27 calculators follow the same steps.

### Inventory (all user-facing messages in `src/lib/math`)

| Module | Keys | English text (byte-identical in `errors/en.json`) |
|---|---|---|
| `parse.ts` — `parseNumber` | `parse.empty`, `parse.invalid`, `parse.zero-denominator`, `parse.too-large` | "Enter a value." / "Enter a valid numerical value." / "The denominator of a fraction cannot be zero." / "Enter a smaller value." |
| `equation.ts` — `parseEquation` | `equation.empty`, `equation.invalid` | "Enter a valid equation, for example y = 2x + 1." (both) |
| `rate.ts` — `averageRateOfChange` | `rate.invalid-function`, `rate.undefined-at-endpoint`, `rate.equal-endpoints` | "Enter a valid function, for example f(x) = x²." / "The function is undefined at one or both interval endpoints." / "The interval endpoints must be different." |
| `functionParser.ts` — `parseFunction` / `averageRateOfChangeFromFunction` | `function.empty`, `function.empty-expression`, `function.invalid`, `function.too-long`, `function.not-finite-endpoints`, `function.equal-endpoints`, `function.undefined-at-endpoint`, `function.bad-number`, `function.number-too-large`, `function.unexpected-character`, `function.unexpected-end`, `function.unexpected-token`, `function.unexpected-trailing-input`, `function.unknown-function`, `function.unknown-identifier`, `function.function-needs-parens`, `function.missing-closing-paren`, `function.missing-closing-paren-after` | See `errors/en.json` (34 keys total). Templated ones keep `{near}`, `{name}`, `{char}`, `{a}`, `{b}` placeholders, filled from the error's `params`. |
| `table.ts` — `validateTable` | `table.empty`, `table.too-few`, `table.identical-pair`, `table.vertical-interval` | "The table is empty. Enter at least two points." / "Enter at least two points to find a slope." / "Two rows contain identical points, so no unique line (and no slope) is determined." / "Two rows share the same x value, so that interval is vertical and its slope is undefined." |

### What is NOT in the catalogue

- `steps.ts` step text (`slopeSteps`) and `slope.ts`
  `classification` ("Positive slope", …) are user-facing but are NOT
  error objects: they travel inside the calculator's own
  `EN_STRINGS.templates` (step templates) and a `classify(strings,
  kind)` lookup in the calculator lib. `slopeGraph.ts` labels are
  likewise passed as a labels object (`SlopeGraphLabels` /
  `DEFAULT_LABELS`, optional 3rd param of `createSlopeGraph`).
- `table.ts` `analyzeTable` issues are NOT error objects — they are
  templated sentences built with row numbers. The catalogue reserves
  `table.interval-identical`, `table.interval-vertical` and
  `table.nonconstant` (with `{a}`/`{b}` params) for the day a
  calculator wires them; no calculator does yet.

### Shape and rules

- Every math error object carries **`key`** (stable, namespaced, e.g.
  `parse.invalid`), **`message`** (the English text, unchanged) and
  optional **`params`** (values for `{placeholders}`). `code` is the
  coarse legacy code and is kept for backward compatibility only —
  several distinct messages share `code: 'invalid'`, so **never look
  a message up by code**.
- `src/i18n/errors/<locale>.json` is a flat map `key -> message`.
  The EN file is the source of truth: every value is copied
  byte-identically from the string the math module produces today.
  A translated file translates the values and keeps the keys and the
  `{placeholders}` exactly.
- `resolveMathError(errors, error)` returns `errors[error.key]`
  with `{placeholders}` filled from `error.params`, and falls back
  to `error.message` (English) when the catalogue has no entry for
  the key. A missing translation can therefore never break a
  calculator — it renders English. `getErrors(locale)` falls back
  to EN when a locale file is missing, exactly like `getChrome()`,
  and throws only when the EN file itself is absent.
- **Vite-only loader caveat.** `src/i18n/errors.ts` uses a top-level
  `import.meta.glob` (exactly like `pages.ts` / `chrome.ts`) and must
  only be imported from Astro components / PageRenderer. It must
  NOT be imported from a calculator lib: the dump script imports
  libs under plain Node, where `import.meta.glob` does not exist.
  (A `typeof import.meta.glob` guard does NOT save it — Vite
  transforms the glob call but leaves the guard evaluating to
  `"undefined"` at runtime, so the catalogue comes back empty and
  the build throws "Missing EN error catalogue".) The pure helpers
  (`SharedErrors`, `MathError`, `fillErrorTemplate`,
  `resolveErrorMessage`, `resolveMathError`) live in
  `src/i18n/errorMessages.ts`, which has no glob and no JSON import
  — libs import from there. `errors.ts` re-exports them for
  component convenience.

### Wiring a calculator (the homepage is the worked example)

1. The lib takes `errors: SharedErrors = {}` as an optional last
   parameter of `init*()` (default `{}` = English fallback via
   `resolveMathError`; the component always passes the locale
   catalogue in). Import the helpers from
   `../../i18n/errorMessages.js` — never from `../../i18n/errors.js`.
2. Every place that renders a math error uses
   `resolveMathError(errors, parsed.error)` instead of
   `parsed.error.message`. (Other calculators currently still do
   the latter, e.g. `conversionCalculator.ts:196`,
   `desmosSlopeCalculator.ts:204,333,635`, `equationOfLine.ts:404`,
   `golfSlopeCalculator.ts:285`, `interceptForm.ts:790,877`,
   `linearRegressionCalculator.ts:222,224` — each needs this step.)
3. The component takes an `errors` prop (default `EN_ERRORS` from
   `../../i18n/errors.js`), serialises it into a
   `<script type="application/json">` block next to the calculator
   strings block, and passes it to `init*()` from its module
   script. No `define:vars` (same rule as for strings).
4. PageRenderer passes the page locale's catalogue
   (`getErrors(locale)`) to every mapped calculator component as
   the `errors` prop. Components that do not use it ignore it.
5. Add a unit test per new `key` (extend the existing
   `tests/unit/parse.test.ts` / `table.test.ts` pattern — assert the
   `key` on the error object, not only the message).

## How to add a page / locale (later workers)

**A new translated page (one locale at a time):**

1. Copy the EN page's structure into
   `src/i18n/pages/<slug>/<locale>.json` following the schema above.
   Extract the EN file verbatim first (title/meta/H1/lead/sections/
   FAQs/HowTo/related/breadcrumbs/authorNote), then translate field
   by field. The `calculator` key comes from the dump script after
   that calculator's lib + component have been converted the way
   `slopePercentage` was (see below).
2. If the page's calculator component has no `strings` prop yet,
   convert it first: extract every user-facing string the lib
   produces into `EN_STRINGS`, thread `strings` through the compute
   functions and `init*()`, make the component render labels from a
   `strings` prop, pass graph labels through, and map the component
   in PageRenderer's `CALCULATORS` record. Verify the EN page's
   built HTML is unchanged (diff `dist/<slug>/index.html` before/after).
3. Convert the page itself into a thin shell that loads
   `getPageContent(slug, "en")` + `getChrome("en")` and renders
   `PageRenderer` — exactly like
   `src/pages/slope-percentage-calculator/index.astro`.
4. Add `chrome/<locale>.json` if it does not exist yet (translate
   `chrome/en.json` field by field; brand/email/URLs stay as-is).
5. Build + verify: `npm run build` (page count must not change
   except for the new locale pages), `npx tsc --noEmit`, `npm test`,
   full Playwright suite, `node scripts/seo-audit.mjs`.

**A new locale for an already-converted page:** just add
`src/i18n/pages/<slug>/<locale>.json` (+ `chrome/<locale>.json` if
missing). The `[locale]` routes pick it up automatically — no route
changes needed. hreflang / `og:locale:alternate` / the language
switcher grow automatically from `pageHasLocale()`.

**A new calculator component:** add it to the `CALCULATORS` map in
`src/components/i18n/PageRenderer.astro` (`slug -> component`). The
component must accept a `strings` prop shaped like
`CalculatorStrings`.

## What the header/footer/SEO do per locale

- `<html lang>` uses `htmlLang` (`en-US`, `pt-BR`, …), `dir` is `rtl`
  only for Arabic. Trust pages keep `lang="en-US"`.
- `hreflang` (all locales where the page **actually exists** +
  `x-default` = unprefixed EN URL), `og:locale` and
  `og:locale:alternate` render on translated pages only. In Phase 1
  only EN exists, so the example page carries `x-default` + `en`.
- Canonical is self-referencing per locale (`/es/<slug>/`).
  JSON-LD `inLanguage` is the page's `htmlLang`.
- Header/footer hrefs to translated pages are locale-prefixed
  (`/{locale}/{slug}/`, locale homepage `/{locale}/`); hrefs to trust
  pages are never prefixed.
- The language switcher lists all 18 locales (native names, no
  flags): same page in that locale when it exists, else that locale's
  homepage; on trust pages every entry links to the locale homepage.
  Switcher links are **absolute URLs** on purpose: the SEO audit
  crawls every relative internal href and fails on targets that do
  not exist yet, and locale targets do not exist until their JSON
  lands. (Absolute hreflang links are likewise invisible to that
  crawl.)

## Verification (Phase 1 baseline)

`npm run build` → 35 pages (34 indexable + 404); the `[locale]`
routes build 0 extra pages until a non-EN JSON lands.
`npx tsc --noEmit` clean. `npm test` → 463/463. Full Playwright
suite → 249/249. `node scripts/seo-audit.mjs` → 859/859.
EN diff proof: `dist/slope-percentage-calculator/index.html` before
vs after the refactor for the example page, and
`dist/index.html` / `dist/calculators/index.html` before vs after
for the homepage / directory (Phase 2A). Pre-change copies were kept in a
local backup folder (`i18n-en-backup/`: `home-before.html`,
`calculators-before.html`, `en-diff.mjs`); the diff compares JSON-LD blocks parsed (count +
deep equality) and visible body text, and reports head
hreflang / `og:locale` separately. Expected result: JSON-LD
identical, visible text identical except the intended head additions
(`dir`, hreflang `x-default` + `en`, `og:locale en_US`). One audit
quirk to know: the homepage H1 check in `scripts/seo-audit.mjs`
accepts `&amp;` as well as `&` — H1s now render from JSON via an
expression, so `&` is emitted escaped (valid HTML, same text), the
same way the title check already accepted both.
