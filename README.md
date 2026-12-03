# CalculatorSlope

CalculatorSlope is a calculator-first educational mathematics website at
https://calculatorslope.com — a free Slope Calculator plus 27 specialised
slope calculators, in 18 languages. All calculators run entirely in the
browser; there is no database, API key, or backend.

## What's in this repo

- **Homepage Slope Calculator** with 5 modes — Two Points, Equation,
  Rise & Run, Graph, Table — with exact fractions, an interactive SVG
  graph, step-by-step solutions, worked examples and FAQs.
- **27 sub-calculators**, all listed on the `/calculators/` directory:
  `ada-ramp-calculator`, `average-rate-change-calculator`,
  `desmos-slope-calculator`, `drainage-slope-calculator`,
  `feet-inches-slope-calculator`, `golf-slope-calculator`,
  `height-distance-slope-calculator`, `landscape-slope-calculator`,
  `line-equation-calculator`, `linear-regression-calculator`,
  `metric-slope-calculator`, `numpy-slope-calculator`,
  `parallel-perpendicular-line-calculator`, `pipe-slope-calculator`,
  `point-slope-form-calculator`, `qgis-slope-calculator`,
  `ramp-slope-calculator`, `rise-over-run-calculator`,
  `road-slope-calculator`, `roof-pitch-calculator`,
  `slope-conversion-calculator`, `slope-grade-calculator`,
  `slope-intercept-form-calculator`, `slope-percentage-calculator`,
  `slope-ratio-calculator`, `slope-to-degrees-calculator`,
  `table-slope-calculator`.
- **5 trust/legal pages** (English only): About, Contact, Editorial Policy,
  Privacy Policy, Terms of Use. The contact page is mailto-only — no form,
  no data collection.
- **18 languages:** en, hi, es, ru, fr, de, it, pt, bn, ja, ko, ms, pl, id,
  ar, bg, tr, sv. English is the default unprefixed locale; other locales
  live under `/<locale>/`; Arabic is RTL. Translations are agent-written and
  have not had a native review yet.
- **528 pages built** (527 indexable + 404): 29 translatable URLs × 18
  locales + 5 trust pages + 404. Each calculator page has a Related
  Calculators grid, live search over the calculators, and a back-to-top
  button.

## Project status

- **Pre-deploy.** The site is built and verified but not deployed to the
  production domain.
- Author: James Smith (confirmed by the owner; name only — no credentials,
  biography, photo or social profiles are invented anywhere on the site).
- Contact: `support@calculatorslope.com` (verified receivable).
- Analytics (GA4) and Search Console verification are planned **after**
  deployment. No analytics, ads, cookies, or tracking scripts are in the
  build today.
- Native review of the 17 non-English translations is still recommended
  before launch.

## Prerequisites

- Node.js 22.23.4 or later (pinned in `.nvmrc`; developed with Node
  v24.22.1)
- npm 10 or later (developed with npm 10.9.4)
- No other services are required.

## Local setup

```sh
cd calculatorslope
npm install
npm run dev        # local dev server at http://localhost:4321
```

## Commands

| Command | Action |
|---|---|
| `npm install` | Installs dependencies |
| `npm run dev` | Starts the dev server at `localhost:4321` |
| `npm run build` | Builds the production site to `./dist/` (528 pages) |
| `npm run preview` | Serves the production build locally for testing |
| `npm test` | Runs the Vitest unit suite (math engine, 1,053 tests) |
| `npx playwright test` | Runs the Playwright end-to-end suite (302 tests; requires `npx playwright install chromium` once) |
| `npx tsc --noEmit` | Type check |
| `node scripts/seo-audit.mjs` | On-page SEO audit (19,860 checks) |
| `node scripts/meta-audit.mjs` | Meta / hreflang audit (67,721 checks) |

If the build runs out of memory, retry with
`NODE_OPTIONS=--max-old-space-size=4096 npm run build`.

## Project structure

```text
calculatorslope/
├── public/
│   ├── favicon.svg / favicon.ico  # Brand mark
│   ├── og-image.png               # Open Graph image (1200×630)
│   ├── robots.txt / sitemap.txt / llms.txt
│   └── images/                    # Slope-type SVG diagrams
├── src/
│   ├── config/site.ts             # Brand, origin, author, support contact
│   ├── layouts/
│   │   ├── BaseLayout.astro
│   │   └── CalculatorLayout.astro
│   ├── components/
│   │   ├── layout/                # Header, Footer
│   │   ├── seo/                   # Seo.astro (meta, canonical, OG, JSON-LD)
│   │   ├── calculators/           # One island shell per calculator
│   │   ├── content/               # Formula (KaTeX), Faq, RelatedCalculators,
│   │   │                          # CalculatorSearch
│   │   └── i18n/                  # PageRenderer.astro
│   ├── i18n/                      # Locales, chrome strings, per-page JSONs
│   │   ├── locales.ts             # The 18 locales
│   │   ├── chrome/                # Header/footer/search strings per locale
│   │   └── pages/<slug>/<locale>.json
│   ├── lib/
│   │   ├── math/                  # Engine: fractions, parsing, slope,
│   │   │                          # equations, angles, rate of change, steps
│   │   ├── graphing/              # Interactive SVG graphs (no external lib)
│   │   ├── calculators/           # Per-calculator wiring (one shared state)
│   │   └── search.ts / calculatorSearch.ts
│   ├── pages/
│   │   ├── index.astro            # Homepage
│   │   ├── 404.astro
│   │   ├── [locale]/              # index.astro + [page].astro (18 locales)
│   │   ├── <calculator>-calculator/  # 27 sub-calculator pages (EN source)
│   │   ├── calculators/           # Directory of all calculators
│   │   └── about/ contact/ editorial-policy/ privacy-policy/ terms-of-use/
│   └── styles/                    # Design tokens, global, typography
├── tests/
│   ├── unit/                      # Vitest: math engine edge-case matrix
│   └── e2e/                       # Playwright: modes, graphs, search,
│                                  # responsive, a11y, locale smoke tests
├── scripts/                       # seo-audit, meta-audit, lighthouse, dumps
├── docs/                          # Build log
├── .github/workflows/ci.yml       # Build + type check + tests on push/PR
├── .nvmrc                         # Node 22.23.4
├── astro.config.mjs
├── package.json
└── README.md
```

## Design system

- Palette: Midnight Navy `#0F172A`, Royal Indigo `#4F46E5`, Dark Indigo
  `#4338CA`, Soft Indigo `#EEF2FF`, Cloud White `#F8FAFC`, Pure White
  `#FFFFFF`, Slate Gray `#475569`, Muted Slate `#64748B`, Light Border
  `#E2E8F0`, Graph Blue `#2563EB`, Purple Accent `#7C3AED`, Error Red
  `#B91C1C`. No green primary, no neon, no heavy gradients.
- Typography: Inter (self-hosted WOFF2 via `@fontsource/inter`), KaTeX for
  mathematical notation (rendered at build time).
- Layout: mobile-first, tool-first. Maximum container 1200px; calculator
  workspace split 44% inputs / 56% results + graph on desktop.

## Mathematical engine

`src/lib/math` is the single source of truth. It uses exact rational
arithmetic (BigInt fractions), a restricted equation parser (never `eval()`),
and typed validation errors — outputs are never `NaN` or unexplained
`Infinity`. Edge cases are covered by the Vitest suite, including the full
§29 test matrix (vertical/horizontal/identical points, fractions, decimals,
angles, percentages, degenerate equations, rate of change). Graphs are
collision-aware: labels are placed to avoid overlaps and axes auto-fit the
data.

## SEO

- Static HTML: H1, intro, educational content, formulas, examples and FAQs
  are all in the initial HTML; the calculator enhances it client-side.
- Self-referencing canonical (`https://calculatorslope.com/`), Open Graph
  (with 1200×630 image dimensions), Twitter image, JSON-LD (WebSite,
  WebPage, WebApplication, FAQPage, HowTo, BreadcrumbList). No fabricated
  ratings, reviews, counts, awards, credentials or social profiles.
- Titles and metas carry the year 2027 (refresh yearly).
- Sitemap: 527 URLs with hreflang for all 18 locales plus x-default;
  `sitemap.txt` and `llms.txt` are generated alongside it. `robots.txt`
  allows all and references both sitemaps.
- Audit scripts: `scripts/seo-audit.mjs` and `scripts/meta-audit.mjs`
  re-check every built page (titles, metas, canonicals, hreflang, OG,
  JSON-LD, button templates, aria-labels).

## Known limitations

- Translations are agent-written; no native review has been done yet in any
  of the 17 non-English locales.
- On very flat graphs (pipe/ramp) the "Rise" label sits on the line itself
  (readable via its white halo); edge tick labels can clip slightly at the
  view edge on wide graphs.

## Deployment (Cloudflare Pages from GitHub)

- Build command: `npm run build`
- Output directory: `dist`
- Framework preset: Astro (no adapter — static build)
- Node version: 22.23.4, pinned via `.nvmrc` (Cloudflare Pages does not
  read `package.json` `engines`)
- Site URL: `https://calculatorslope.com` (`trailingSlash: 'always'`)
- CI: GitHub Actions (`.github/workflows/ci.yml`) runs `npm ci`, build,
  type check and tests on every push and pull request.

## License

MIT — see [LICENSE](LICENSE).
