/**
 * Site-wide configuration for CalculatorSlope.
 * Single source of truth for brand, origin, author and support contact.
 * Author name is supplied by the owner (James Smith) — no credentials,
 * biography, photo or social profiles are invented anywhere on the site.
 */
export const SITE = {
	name: 'CalculatorSlope',
	domain: 'calculatorslope.com',
	origin: 'https://calculatorslope.com',
	author: 'James Smith',
	supportEmail: 'support@calculatorslope.com',
	language: 'en-US',
	description:
		'Calculate the slope of a line from two points, an equation, or rise and run. Get exact fractions, decimals, interactive graphs, and step-by-step solutions.',
} as const;

export const CANONICAL_HOME = `${SITE.origin}/`;
