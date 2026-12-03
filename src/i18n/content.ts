/**
 * content.ts — the PageContent schema for translated CalculatorSlope pages.
 *
 * One JSON file per page per locale lives at
 * src/i18n/pages/<slug>/<locale>.json and must satisfy PageContent.
 * The EN file is extracted verbatim from the current EN page; later
 * workers translate it field by field (see src/i18n/README.md).
 *
 * Text rules (enforced by convention, not by the type system):
 * - `p` / list / steps / h3 text uses **...** markers for bold; the
 *   renderer turns them into <strong>. Raw <a href="..."> HTML is
 *   allowed inside those strings and is rendered as-is.
 * - Templates use {placeholder} markers, filled from structured data
 *   by the calculator lib / renderer. Never translate the placeholder
 *   names, and never move a placeholder into a different sentence
 *   where its value would stop making sense.
 * - Formulas: translators change ONLY the words inside \text{...}.
 * - Brand, author, email, URLs, numbers and the year 2027 are never
 *   translated (see README.md).
 */

/** One worked-example card. `values` keys become data-* attributes on
 *  the "Try This Example" button (known keys: rise, run, value, num,
 *  den, percent, x1, y1, x2, y2). `mode` is the calculator mode the
 *  button loads. `attrs` holds any further data-* attributes the
 *  button needs, keyed WITHOUT the `data-` prefix (e.g. `slope` ->
 *  data-slope); it must not repeat a `values` key. */
export interface ExampleBlock {
  title: string;
  given: string;
  steps: string[];
  answer: string;
  mode: string;
  values: Record<string, string>;
  attrs?: Record<string, string>;
}

export interface RelatedEntry {
  name: string;
  /** Unprefixed EN path, e.g. "/slope-to-degrees-calculator/". The
   *  renderer locale-prefixes it on non-EN pages. */
  href: string;
  description: string;
  /** Icon key from the RelatedCalculators icon map (matched by href
   *  there today; kept so a future renderer can select by key). */
  icon?: string;
  /** Name of the published calculator that serves this intent, when
   *  the entry is a same-intent alias (directory only). Not rendered;
   *  the description already says which tool serves it. */
  sameIntent?: string;
}

/** One card in a "typeGrid" block (homepage Types of Slope): a
 *  diagram, a heading and one paragraph. */
export interface TypeCard {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  heading: string;
  text: string;
}

export type ContentBlock =
  | { type: "p"; text: string }
  /** A second lead paragraph: renders as a bare <p class="lead">
   *  right after the page lead (outside any .reading div), exactly
   *  as the hand-written pages had it. Used by the introBlocks of
   *  the pages whose original has two lead paragraphs. */
  | { type: "lead"; text: string }
  | { type: "list"; items: string[] }
  | { type: "steps"; items: string[] }
  | { type: "formula"; tex: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "visual"; src: string; alt: string; caption?: string; width?: number; height?: number }
  | { type: "example"; title: string; given: string; steps: string[]; answer: string; mode: string; values: Record<string, string>; attrs?: Record<string, string> }
  | { type: "h3"; text: string }
  | { type: "related"; items: RelatedEntry[] }
  /** Renders a CalculatorSearch box from the page's `search` strings.
   *  When a section (or `introBlocks`) contains a search block, the
   *  renderer does NOT also render one after the lead. */
  | { type: "search" }
  /** Grid of diagram cards (homepage Types of Slope). Rendered as
   *  <div class="type-grid"> with one <article class="type-card">
   *  per card, exactly as the hand-written homepage does. */
  | { type: "typeGrid"; cards: TypeCard[] }
  /** Renders the page's `relatedGroups` in place, as the homepage's
   *  related-calculators groups: one <div class="related-group"
   *  data-search-group> per group, an <h3> heading and a
   *  RelatedCalculators grid (titleTag h4). When a section contains
   *  this block, the renderer does NOT also render relatedGroups
   *  after the sections. */
  | { type: "relatedGroups" }
  /** Escape hatch ONLY for markup no other block can express.
   *  Avoid unless forced; prefer a typed block. */
  | { type: "html"; html: string };

export interface ContentSection {
  id: string;
  h2: string;
  blocks: ContentBlock[];
}

export interface FaqItem {
  question: string;
  /** May contain raw HTML (e.g. links); rendered via set:html. */
  answer: string;
}

export interface HowToStep {
  name: string;
  text: string;
}

/** Calculator UI strings + presentation templates for one page.
 *  `ui` holds static labels (no placeholders). `templates` holds
 *  strings with {placeholders}, filled from structured calculator
 *  data. The per-calculator lib module owns the key list and exports
 *  EN_STRINGS; paste that object here verbatim (see
 *  scripts/dump-calc-strings.mjs) — never hand-copy it. */
export interface CalculatorStrings {
  ui: Record<string, string>;
  templates: Record<string, string>;
}

export interface BreadcrumbItem {
  label: string;
  /** Unprefixed EN path; omitted on the current page. */
  href?: string;
}

export interface RelatedGroup {
  heading: string;
  entries: RelatedEntry[];
}

export interface SearchContent {
  label: string;
  placeholder: string;
  clearLabel: string;
  countTemplate: string;
  noResultsTemplate: string;
  /** Id of the container holding [data-search-item] elements. */
  targetId: string;
}

export interface PageContent {
  /** Page slug, "" for the homepage. Must match the file's directory. */
  slug: string;
  title: string;
  description: string;
  h1: string;
  /** Lead paragraph; **...** markers become <strong>. */
  lead: string;
  /** When true, the H1 + lead render inside <div class="reading">
   *  (reading-max width) instead of directly in the container.
   *  The /calculators/ directory does this; the homepage does not. */
  leadInReading?: boolean;
  /** Reading blocks rendered inside <div class="reading"> right after
   *  the lead, before the calculator and the sections. The directory
   *  uses this for its diagram, its second paragraph and its search
   *  box. Only p / lead / visual / search / html blocks make sense
   *  here. A leading `lead` block renders as a bare
   *  <p class="lead"> directly after the lead instead — see
   *  PageRenderer. */
  introBlocks?: ContentBlock[];
  /** Calculator strings; omitted on pages with no calculator (e.g.
   *  the /calculators/ directory). When present, PageRenderer requires
   *  a component mapped for the slug — it throws otherwise. */
  calculator?: CalculatorStrings;
  sections: ContentSection[];
  /** FAQ section; omitted on pages with no FAQs (e.g. the
   *  /calculators/ directory). No FAQ section and no FAQPage JSON-LD
   *  are rendered when this is absent. */
  faqs?: { heading: string; items: FaqItem[] };
  /** HowTo JSON-LD; omitted on pages with no HowTo (e.g. the
   *  /calculators/ directory). No HowTo block is emitted then. */
  howto?: { name: string; steps: HowToStep[] };
  /** Name for the WebApplication JSON-LD block. Defaults to the H1;
   *  the homepage overrides it with "Slope Calculator". Only used
   *  when `calculator` is present (no calculator, no WebApplication
   *  block — that is how the directory stays at two JSON-LD blocks). */
  webAppName?: string;
  /** Emit the site-level WebSite JSON-LD block. Only the homepage
   *  sets this; subpages must not have a WebSite block. */
  includeWebSite?: boolean;
  /** Label for the "Try This Example" button on example cards. */
  tryIt: string;
  breadcrumbs: BreadcrumbItem[];
  /** Author-note HTML (rendered via set:html inside the author-note
   *  aside). Author name, brand and the editorial-policy link are
   *  never translated. */
  authorNote: string;
  /** Related-calculator groups (homepage / directory style). Most
   *  calculator pages instead carry a `related` block inside a
   *  section. Rendered after the sections ONLY when no section
   *  contains a `relatedGroups` block (the homepage renders its
   *  groups in place inside its related-calculators section). */
  relatedGroups?: RelatedGroup[];
  /** How page-level relatedGroups render. "cards" (default) is the
   *  per-group content-section with a RelatedCalculators grid;
   *  "list" is the /calculators/ directory style: a
   *  <div id="<search.targetId>"> wrapping one content-section per
   *  group with a <ul class="directory-list"> of entries. */
  relatedGroupsStyle?: "cards" | "list";
  /** Renders a CalculatorSearch box after the lead when present.
   *  A `search` block inside a section or `introBlocks` takes
   *  precedence: the renderer then renders the box in place and
   *  does NOT also render one after the lead. */
  search?: SearchContent;
}

/** One link in a chrome nav group (dropdown / footer). `href` is an
 *  unprefixed EN path; the renderer locale-prefixes it on non-EN
 *  pages exactly as it does for navigation.ts hrefs. */
export interface ChromeNavLink {
  label: string;
  href: string;
}

/** One dropdown / footer group: a heading plus its links. Mirrors
 *  NavGroup in src/config/navigation.ts. */
export interface ChromeNavGroup {
  group: string;
  links: ChromeNavLink[];
}

/** Chrome strings shared by Header / Footer / BaseLayout for one locale.
 *  Loaded from src/i18n/chrome/<locale>.json (see chrome.ts). */
export interface ChromeContent {
  nav: {
    home: string;
    about: string;
    contact: string;
    calculators: string;
    menu: string;
  };
  /** Calculators dropdown groups. Mirrors CALCULATOR_GROUPS in
   *  navigation.ts (same groups, labels and hrefs in EN). Non-EN
   *  pages render the dropdown from here; EN pages keep using
   *  navigation.ts so their output is unchanged. */
  navGroups: ChromeNavGroup[];
  footer: {
    description: string;
    /** Reserved: heading for the calculators column once the footer
     *  group headings are localised (they still come from
     *  src/config/navigation.ts in Phase 1). */
    calculators: string;
    company: string;
    legal: string;
    browse: string;
    allCalculators: string;
    contact: string;
    /** Template with a {year} placeholder. */
    copyright: string;
  };
  /** Footer calculator columns. Mirrors FOOTER_CALCULATORS in
   *  navigation.ts. Non-EN pages render from here; EN keeps
   *  navigation.ts. */
  footerCalculators: ChromeNavGroup[];
  /** Footer company links. Mirrors FOOTER_COMPANY. */
  footerCompany: ChromeNavLink[];
  /** Footer legal links. Mirrors FOOTER_LEGAL. */
  footerLegal: ChromeNavLink[];
  backToTop: string;
  skipLink: string;
  breadcrumbHome: string;
  breadcrumbLabel: string;
  languageLabel: string;
  /** Template for the related-calculator card button, with a {name}
   *  placeholder. Word order is per locale: verb-final languages put
   *  the verb after the name (ja "{name}を使う", de "{name} verwenden"). */
  useButtonTemplate: string;
  /** aria-label for the main navigation <nav>. */
  mainNavLabel: string;
  /** Defaults for CalculatorSearch; a page's own search strings win
   *  when it defines them. */
  search: {
    label: string;
    placeholder: string;
    clearLabel: string;
    countTemplate: string;
    noResultsTemplate: string;
  };
}
