import { expect, it } from "vitest";
import { sampleDrivetrainRoute } from "./drivetrainRoute";

it("samples a closed rectangle uniformly in one pass", () => {
  const { length, points } = sampleDrivetrainRoute("M 0 0 L 10 0 L 10 10 L 0 10 Z", 1);
  expect(length).toBe(40);
  expect(points).toHaveLength(40);
  expect(points[0]).toEqual({ x: 0, y: 0 });
  expect(points[15]).toEqual({ x: 10, y: 5 });
  expect(points[39]).toEqual({ x: 0, y: 1 });
});

it.each([0, 1])("samples clockwise/counterclockwise circular arcs (sweep %i)", sweep => {
  const { length, points } = sampleDrivetrainRoute(`M 10 0 A 10 10 0 0 ${sweep} -10 0 A 10 10 0 0 ${sweep} 10 0 Z`);
  expect(length).toBeCloseTo(20 * Math.PI);
  points.forEach(p => expect(Math.hypot(p.x, p.y)).toBeCloseTo(10));
  expect(Math.sign(points[1].y)).toBe(sweep ? 1 : -1);
});

it.each([0, 1])("respects large-arc flags (large %i)", large => {
  const { length } = sampleDrivetrainRoute(`M 10 0 A 10 10 0 ${large} 1 0 10`);
  expect(length).toBeCloseTo(10 * Math.PI * (large ? 1.5 : 0.5));
});

it("handles zero-length segments, exponent coordinates and SVG radius correction", () => {
  const { length, points } = sampleDrivetrainRoute("M 1e1 0 L 10 0 A 5 5 0 0 1 -10 0");
  expect(length).toBeCloseTo(10 * Math.PI);
  expect(points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
  expect(sampleDrivetrainRoute("M 0 0 Z").points).toEqual([]);
});
