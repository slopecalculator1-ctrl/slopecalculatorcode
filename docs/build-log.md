# CalculatorSlope — Build Log (Phase 1 + Phase 2)

## 2026-12-02 — Scaffold and foundation

- `npm create astro@latest calculatorslope -- --template minimal --typescript strict --install --no-git`
  → Astro 7.4.14 (latest stable at build time; the brief's "5.x" predates the
  7.x release), TypeScript strict. Exit 0.
- `npm install katex @fontsource/inter @astrojs/sitemap`
  → katex 0.19.1, @fontsource/inter 5.3.0, @astrojs/sitemap 3.7.7. Exit 0.
- `npm install -D vitest` → vitest 5.1.2. Exit 0.
- Created: `astro.config.mjs` (site https://calculatorslope.com,
  trailingSlash 'always', sitemap integration), `src/config/site.ts`,
  `src/styles/tokens.css`, `global.css`, `typography.css`, `utilities.css`,
  `src/components/seo/Seo.astro`, `src/layouts/BaseLayout.astro`,
  `src/layouts/CalculatorLayout.astro`,
  `src/components/layout/Header.astro` (links only to `/`),
  `src/components/layout/Footer.astro` (no dead links),
  `public/robots.txt`, `public/favicon.svg` (brand mark),
  `public/og-image.png` (1200×630, generated with Pillow 10.2.0),
  `public/images/` slope-type diagrams (positive, negative, horizontal,
  vertical — descriptive filenames, titles/descs inside each SVG).
- Created content components: `Formula.astro` (KaTeX, build-time),
  `Faq.astro` (native details/summary, content in rendered HTML),
  `ExampleCard.astro` (functional Try This Example via data attributes).
- Created `src/lib/graphing/slopeGraph.ts` (SVG graph: axes, grid, draggable
  points, rise/run triangle, zoom/reset, equal X/Y scaling, keyboard arrows).
- Created `src/components/calculators/SlopeCalculator.astro` (shell: 5 mode
  tabs, panels, results, graph, steps) and
  `src/lib/calculators/slopeCalculator.ts` (single shared state; all modes
  are views over one pair of points).
- Created `src/pages/index.astro` (homepage: exact title/meta/H1/intro,
  content sections per Prompt 02 §10, 6 worked examples, 8 FAQs, JSON-LD
  WebSite + WebPage + WebApplication + FAQPage, author attribution name-only)
  and `src/pages/404.astro` (noindex).

## Math engine (delegated, then recovered)

- First attempt: a single subagent for the whole engine failed with a model
  output truncation error and wrote no files. No engine files existed after
  the failure — verified with `find src/lib tests`.
- Recovery: split the engine into three parallel subagents with tight,
  contract-pinned scopes (core rational/parsing/formatting; slope/angle/rate;
  equations/steps/index). Each runs scoped vitest + tsc checks.
- Engine delivered: 9 source files + 8 test files in src/lib/math and
  tests/unit. Full suite: **108/108 vitest tests pass** (fraction 21, parse
  12, format 10, slope 13, angle 16, rate 9, equation 22, steps 5).
  `tsc --strict` clean. No `eval()` / `Function()` anywhere in the engine
  (verified by grep; the only "eval" matches are the internal `evaluate`
  function name and "never eval()" comments).

## 2026-12-02 — Integration bugs found by the build and the test suite

- `src/layouts/BaseLayout.astro` imported CSS as `../../styles/*.css`
  (wrong — styles live at `src/styles/`). Fixed to `../styles/*.css`.
  First build failed with UNRESOLVED_IMPORT; second build passed.
- `src/lib/calculators/slopeCalculator.ts` had 5 strict-TS errors, all fixed:
  `r.message` → `r.error.message` (ParseOutcome failure branch),
  `slope.kind === 'line'` → `slope.kind !== 'identical'` (rise/run shown
  for any two distinct points), and two `root` possibly-null errors inside
  nested closures (added a narrowed `const rootEl` copy).
- `src/lib/graphing/slopeGraph.ts` `el()` helper wrote `String(undefined)`
  into attributes; fixed to skip undefined values.
- Playwright first run: 38 passed, 8 failed. Root causes found and fixed:
  1. **Table third row bug (real product bug):** setMode built the third
     row as A + (B − A) = B, so intervals showed "No unique line". Fixed to
     B + (B − A) (e.g. (2,3),(6,11) → third row (10,19)).
  2. **Graph slider ARIA (real a11y bug):** circles had role="slider" but
     no aria-valuenow/min/max, and the svg had role="img" while containing
     focusable descendants (axe: critical + serious). Fixed: slider value
     is the point's x-coordinate with min/max from the visible x-range and
     aria-valuetext "(x, y)"; svg role changed to "group" with
     aria-describedby="graph-desc".
  3. Test-only fixes: `getByRole('button', { name: 'Reset' })` matched both
     "Reset" and "Reset graph" (added `exact: true`); equation-form
     expectation corrected to the spec's own "y = −0.5x + 3" (Prompt 02
     §29); table-edit interval expectation corrected to slope 1/2.
- Rebuilt after fixes; `tsc --strict` clean; re-running the two failing
  spec files (calculator + a11y).
- Re-run: 30/31 passed. One remaining failure — "table mode: add and
  remove rows" timed out on the remove-button click. Diagnosis (trace +
  live probe): the button was stable, visible and enabled, but
  `elementFromPoint` at its center returned the graph SVG — the table
  editor's inputs used the browser default width (~170px each), so the
  table overflowed the 44% inputs column by ~200px and slid under the
  graph, which intercepted clicks. **Real product bug, not a test
  artifact.** Fixed with a dedicated `.table-editor` style (76px X/Y
  inputs, compact cells/buttons), a `.table-scroll` overflow wrapper, and
  `min-width: 0` on `.calc-workspace > *`. Verified live: the remove
  button now sits at x≈535 (inside the inputs column), `elementFromPoint`
  returns the button, and the click removes the row (4 → 3).
- Full Playwright suite re-running after the fix.
- **Full suite: 46/46 PASS** (calculator 31, responsive 10, a11y 5).
  All screenshots captured (21 PNGs in tests/e2e/screenshots/).
- Visual QA of the desktop + mobile screenshots: layout clean, values
  correct, graph renders with rise/run triangle. One cosmetic issue
  found: the "Run: 4" label collided with the Point A label — fixed by
  moving the run label 18px below the run segment.
- Lighthouse (scripts/lighthouse.mjs, Playwright Chromium 1255):
  **Desktop 81/100/100/100, Mobile 100/100/100/100.**
  Desktop Performance 81 is driven by Total Blocking Time 330 ms in the
  simulated lab run; no resource-level opportunity (0 ms savings).
  LCP desktop 1,046 ms / mobile 923 ms; CLS 0.039 / 0; TBT 328 ms / 8 ms.
  INP not measured (Lighthouse does not interact). Full JSON in
  tests/e2e/lighthouse/.
- SEO audit (scripts/seo-audit.mjs): **30/30 checks PASS.**
- Final gate (re-run after the last change): build + vitest + Playwright
  + SEO audit — all green (see below).
- **FINAL GATE (2026-12-02 ~02:21 PKT):** `npm run build` PASS (2 pages);
  `npm test` **108/108**; `npx playwright test` **46/46**; `node
  scripts/seo-audit.mjs` **30/30 PASS**; preview `/` → 200,
  nonexistent path → 404; `tsc --strict` clean. Lighthouse (from the
  previous run, unchanged code except the run-label position):
  desktop 81/100/100/100, mobile 100/100/100/100.
- Preview server stopped after verification.
- **Packaging:** source ZIP `calculatorslope-homepage-phase1-2.zip`
  (86 files, 2.6 MB; excludes node_modules/.git/dist/test-results/.astro;
  includes package.json, lockfile, README, all source, tests, scripts,
  docs) — delivered to the owner.
  Deliverables folder holds 11 reports, 2 Lighthouse summary JSONs and
  21 screenshots.
- **STOP GATE REACHED.** Phase 1 + Phase 2 complete and verified. No
  Phase 3/4 work started. No deploy, no push, no domain/DNS changes.

## Post-handoff correction (2026-12-02 ~02:24 PKT)

- The three engine subagents' final reports flagged that **TypeScript
  was never a project dependency**: the scoped `npx tsc` checks had only
  worked via a transient `--no-save` install (child B) / a borrowed
  binary from another workspace (child A). A fresh `npm install` from
  the delivered ZIP would not have installed it, so the owner could not
  reproduce the type check.
- Fixed: `npm install -D typescript@5.9` (installed 5.9.3) — now a
  proper devDependency in package.json + package-lock.json. Full gate
  re-run after the fix (tsc via npx, build, vitest, SEO audit) — all
  green. Source ZIP re-created and re-copied to your_files.
  `dependencies.md` and `setup-instructions.md` updated to record this.

