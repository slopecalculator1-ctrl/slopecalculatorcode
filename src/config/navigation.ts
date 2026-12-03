/**
 * navigation.ts — single source of truth for header and footer links.
 * Only published pages are listed here. When a new calculator page
 * ships, add it to CALCULATOR_GROUPS (and the footer list) at that time;
 * never list an unpublished page.
 *
 * Grouping matches the directory page (/calculators/): Core Math,
 * Conversions, Construction & Building, Accessibility, Measurement &
 * Units, Data & Specialized.
 *
 * Same-intent names (e.g. Two-Point Slope Calculator) are listed as
 * dropdown/directory entries that link to the published page serving
 * that intent — one URL per intent, no duplicate thin pages.
 */

export interface NavLink {
	label: string;
	href: string;
}

export interface NavGroup {
	group: string;
	links: NavLink[];
}

/** Top-level header links (excluding the Calculators dropdown). */
export const HEADER_LINKS: NavLink[] = [
	{ label: 'Home', href: '/' },
	{ label: 'About', href: '/about/' },
	{ label: 'Contact Us', href: '/contact/' },
];

/** Calculators dropdown, grouped. Only published calculators. */
export const CALCULATOR_GROUPS: NavGroup[] = [
	{
		group: 'Core Math',
		links: [
			{ label: 'Slope Calculator', href: '/' },
			{ label: 'Two-Point Slope Calculator', href: '/' },
			{ label: 'Slope Calculator from Coordinates', href: '/' },
			{ label: 'Slope Calculator with Graph', href: '/' },
			{ label: 'Linear Slope Calculator', href: '/' },
			{ label: 'Geometry Slope Calculator', href: '/' },
			{ label: 'Negative Slope Calculator', href: '/#types-of-slope' },
			{ label: 'Slope Intercept Form Calculator', href: '/slope-intercept-form-calculator/' },
			{ label: 'Point Slope Form Calculator', href: '/point-slope-form-calculator/' },
			{ label: 'Equation of a Line Calculator', href: '/line-equation-calculator/' },
			{ label: 'Parallel and Perpendicular Line Calculator', href: '/parallel-perpendicular-line-calculator/' },
			{ label: 'Slope from Table Calculator', href: '/table-slope-calculator/' },
			{ label: 'Rise Over Run Calculator', href: '/rise-over-run-calculator/' },
			{ label: 'Rate of Change Calculator', href: '/average-rate-change-calculator/' },
		],
	},
	{
		group: 'Conversions',
		links: [
			{ label: 'Slope Percentage Calculator', href: '/slope-percentage-calculator/' },
			{ label: 'Slope to Degrees Calculator', href: '/slope-to-degrees-calculator/' },
			{ label: 'Slope Ratio Calculator', href: '/slope-ratio-calculator/' },
			{ label: 'Slope Conversion Calculator', href: '/slope-conversion-calculator/' },
			{ label: 'Slope Grade Calculator', href: '/slope-grade-calculator/' },
			{ label: 'Engineering Slope Calculator', href: '/slope-percentage-calculator/' },
			{ label: 'Construction Slope Calculator', href: '/slope-percentage-calculator/' },
		],
	},
	{
		group: 'Construction & Building',
		links: [
			{ label: 'Roof Pitch Calculator', href: '/roof-pitch-calculator/' },
			{ label: 'Ramp Slope Calculator', href: '/ramp-slope-calculator/' },
			{ label: 'Road Slope Calculator', href: '/road-slope-calculator/' },
			{ label: 'Drainage Slope Calculator', href: '/drainage-slope-calculator/' },
			{ label: 'Pipe Slope Calculator', href: '/pipe-slope-calculator/' },
			{ label: 'Landscape Slope Calculator', href: '/landscape-slope-calculator/' },
		],
	},
	{
		group: 'Accessibility',
		links: [
			{ label: 'ADA Ramp Calculator', href: '/ada-ramp-calculator/' },
		],
	},
	{
		group: 'Measurement & Units',
		links: [
			{ label: 'Height & Distance Slope Calculator', href: '/height-distance-slope-calculator/' },
			{ label: 'Feet & Inches Slope Calculator', href: '/feet-inches-slope-calculator/' },
			{ label: 'Metric Slope Calculator', href: '/metric-slope-calculator/' },
		],
	},
	{
		group: 'Data & Specialized',
		links: [
			{ label: 'Linear Regression Calculator', href: '/linear-regression-calculator/' },
			{ label: 'NumPy Slope Calculator', href: '/numpy-slope-calculator/' },
			{ label: 'QGIS Slope Calculator', href: '/qgis-slope-calculator/' },
			{ label: 'Desmos Slope Calculator', href: '/desmos-slope-calculator/' },
			{ label: 'Golf Slope Calculator', href: '/golf-slope-calculator/' },
		],
	},
	{
		group: 'Browse',
		links: [
			{ label: 'All Calculators', href: '/calculators/' },
		],
	},
];

/**
 * Footer: published calculator links, grouped like the dropdown.
 * Same-intent names are NOT repeated here — each distinct published
 * tool appears once, so the footer stays readable.
 */
export const FOOTER_CALCULATORS: NavGroup[] = [
	{
		group: 'Core Math',
		links: [
			{ label: 'Slope Calculator', href: '/' },
			{ label: 'Slope Intercept Form Calculator', href: '/slope-intercept-form-calculator/' },
			{ label: 'Point Slope Form Calculator', href: '/point-slope-form-calculator/' },
			{ label: 'Equation of a Line Calculator', href: '/line-equation-calculator/' },
			{ label: 'Parallel and Perpendicular Line Calculator', href: '/parallel-perpendicular-line-calculator/' },
			{ label: 'Slope from Table Calculator', href: '/table-slope-calculator/' },
			{ label: 'Rise Over Run Calculator', href: '/rise-over-run-calculator/' },
			{ label: 'Rate of Change Calculator', href: '/average-rate-change-calculator/' },
		],
	},
	{
		group: 'Conversions',
		links: [
			{ label: 'Slope Percentage Calculator', href: '/slope-percentage-calculator/' },
			{ label: 'Slope to Degrees Calculator', href: '/slope-to-degrees-calculator/' },
			{ label: 'Slope Ratio Calculator', href: '/slope-ratio-calculator/' },
			{ label: 'Slope Conversion Calculator', href: '/slope-conversion-calculator/' },
			{ label: 'Slope Grade Calculator', href: '/slope-grade-calculator/' },
		],
	},
	{
		group: 'Construction & Building',
		links: [
			{ label: 'Roof Pitch Calculator', href: '/roof-pitch-calculator/' },
			{ label: 'Ramp Slope Calculator', href: '/ramp-slope-calculator/' },
			{ label: 'Road Slope Calculator', href: '/road-slope-calculator/' },
			{ label: 'Drainage Slope Calculator', href: '/drainage-slope-calculator/' },
			{ label: 'Pipe Slope Calculator', href: '/pipe-slope-calculator/' },
			{ label: 'Landscape Slope Calculator', href: '/landscape-slope-calculator/' },
		],
	},
	{
		group: 'Accessibility',
		links: [
			{ label: 'ADA Ramp Calculator', href: '/ada-ramp-calculator/' },
		],
	},
	{
		group: 'Measurement & Units',
		links: [
			{ label: 'Height & Distance Slope Calculator', href: '/height-distance-slope-calculator/' },
			{ label: 'Feet & Inches Slope Calculator', href: '/feet-inches-slope-calculator/' },
			{ label: 'Metric Slope Calculator', href: '/metric-slope-calculator/' },
		],
	},
	{
		group: 'Data & Specialized',
		links: [
			{ label: 'Linear Regression Calculator', href: '/linear-regression-calculator/' },
			{ label: 'NumPy Slope Calculator', href: '/numpy-slope-calculator/' },
			{ label: 'QGIS Slope Calculator', href: '/qgis-slope-calculator/' },
			{ label: 'Desmos Slope Calculator', href: '/desmos-slope-calculator/' },
			{ label: 'Golf Slope Calculator', href: '/golf-slope-calculator/' },
		],
	},
];

/** Footer: company links. */
export const FOOTER_COMPANY: NavLink[] = [
	{ label: 'About Us', href: '/about/' },
	{ label: 'Editorial Policy', href: '/editorial-policy/' },
	{ label: 'Contact Us', href: '/contact/' },
];

/** Footer: legal links. */
export const FOOTER_LEGAL: NavLink[] = [
	{ label: 'Privacy Policy', href: '/privacy-policy/' },
	{ label: 'Terms of Use', href: '/terms-of-use/' },
];
