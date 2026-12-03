/**
 * index.ts — public entry point for the math engine.
 * Re-exports every module so callers import from one place.
 */
export * from './fraction.js';
export * from './parse.js';
export * from './format.js';
export * from './types.js';
export * from './slope.js';
export * from './angle.js';
export * from './rate.js';
export * from './equation.js';
export * from './steps.js';
export * from './functionParser.js';
export * from './regression.js';
export * from './table.js';
// conversions.ts is NOT star-exported: its slopeToPercent /
// percentToSlope would collide with the Fraction-only helpers of the
// same names in slope.ts (star-export conflicts silently drop the
// names). Import those two from './conversions.js' directly when the
// number | Fraction overloads are needed.
export {
	degreesToPercent,
	degreesToSlope,
	isSingularAngleDeg,
	percentToDegrees,
	slopeToInclination,
	slopeToRatio,
	slopeToSignedDegrees,
} from './conversions.js';
