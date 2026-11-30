import { expect, it } from "vitest";
import { drivetrainWheelGeometry } from "./drivetrainWheel";

it.each([
  ["700x28C", 622, 28], ["25-622", 622, 25], ["26x2.1", 559, 53.34], ["650Bx47", 584, 47],
] as const)("uses %s to separate tire outside, bead seat and spoke radius", (size, diameter, height) => {
  const wheel = drivetrainWheelGeometry(2130, size);
  expect(wheel.rimDiameter).toBe(diameter);
  expect(wheel.outerRadius).toBeCloseTo(diameter / 2 + height);
  expect(wheel.beadRadius).toBe(diameter / 2);
  expect(wheel.tireHeight).toBeCloseTo(height);
  expect(wheel.spokeRadius).toBe(diameter / 2 - 20);
});

it.each([[678, 635], [620, 590], [560, 507], [559, 507], [450, 406], [254, 203], [700, 635], [647, 622]])(
  "infers the largest catalog rim at least 25 mm below a %i mm outside diameter", (diameter, rim) => {
    const wheel = drivetrainWheelGeometry(diameter * Math.PI);
    expect(wheel.rimDiameter).toBe(rim);
    expect(wheel.outerRadius * 2).toBeCloseTo(diameter);
    expect(wheel.tireHeight).toBeGreaterThanOrEqual(12.5);
  },
);

it("handles unknown tire sizes and invalid circumferences safely", () => {
  expect(drivetrainWheelGeometry(678 * Math.PI, "unknown").rimDiameter).toBe(635);
  for (const circumference of [0, -1, NaN, Infinity]) {
    expect(drivetrainWheelGeometry(circumference).outerRadius).toBe(0);
    expect(drivetrainWheelGeometry(circumference).spokeRadius).toBe(0);
  }
});
