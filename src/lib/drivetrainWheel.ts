import { parseTireSize, WHEEL_SIZES } from "./tireSizes";

// Use the same ISO/ETRTO catalog as the tire picker, plus the common 12-inch
// (203 mm) size supported by its parser. Inferred rims must leave at least
// 25 mm of diameter for the tire (12.5 mm of radial tire height).
const COMMON_RIMS = [...new Set([...WHEEL_SIZES.map(size => size.iso), 203])].sort((a, b) => b - a);

export function drivetrainWheelGeometry(circumferenceMm: number, tireSize?: string) {
  const tire = tireSize ? parseTireSize(tireSize) : null;
  const outerRadius = tire ? tire.iso / 2 + tire.widthMm :
    Number.isFinite(circumferenceMm) && circumferenceMm > 0 ? circumferenceMm / (2 * Math.PI) : 0;
  const rimDiameter = tire?.iso ?? COMMON_RIMS.find(diameter => diameter <= outerRadius * 2 - 25) ?? 0;
  const beadRadius = rimDiameter / 2;
  // A representative box-section rim: the spokes/valve meet its inner edge,
  // not the tire's rolling surface. BSD is the outer/bead-seat edge here.
  const rimDepth = Math.min(20, beadRadius * 0.1);
  const spokeRadius = Math.max(0, beadRadius - rimDepth);
  return { outerRadius, rimDiameter, beadRadius, spokeRadius, rimDepth, tireHeight: Math.max(0, outerRadius - beadRadius) };
}
