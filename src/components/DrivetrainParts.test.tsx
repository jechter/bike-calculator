// @vitest-environment jsdom
import { render, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LacedSpokes, RollerChain, ToothedBelt, beltPulleyOutline, sprocketOutline } from "./DrivetrainParts";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it.each([9, 11, 34, 50, 80])("draws exactly %i tooth crowns in a closed outline", (teeth) => {
  const d = sprocketOutline(teeth, teeth * 12.7 / (2 * Math.PI));
  expect((d.match(/Q /g) ?? []).length).toBe(teeth * 3);
  expect(d.endsWith(" Z")).toBe(true);
  expect(d).not.toMatch(/NaN|Infinity/);
});

it("renders an even, alternating loop of plates and pins from SVG route geometry", () => {
  Object.defineProperties(SVGElement.prototype, {
    getTotalLength: { configurable: true, value: () => 1270 },
    getPointAtLength: { configurable: true, value: (length: number) => ({ x: length, y: 0 }) },
  });
  try {
    const { container, rerender } = render(<svg><RollerChain d="M 0 0 L 1270 0 Z" velocity={0} /></svg>);
    expect(container.querySelectorAll(".dt-link")).toHaveLength(100);
    expect(container.querySelectorAll(".dt-link-outer")).toHaveLength(50);
    expect(container.querySelectorAll(".dt-link-inner")).toHaveLength(50);
    expect(container.querySelectorAll(".dt-link-pin")).toHaveLength(200);
    // Both ends of every light outer plate sit above all dark inner plates,
    // including the joint that closes the loop. Route indices stay intact.
    const plates = Array.from(container.querySelectorAll(".dt-link"));
    expect(plates.slice(0, 50).every(p => p.classList.contains("dt-link-inner"))).toBe(true);
    expect(plates.slice(50).every(p => p.classList.contains("dt-link-outer"))).toBe(true);
    expect(plates[50].getAttribute("data-link-index")).toBe("1");
    expect(plates[99].getAttribute("data-link-index")).toBe("99");
    expect(container.querySelector(".dt-link")?.getAttribute("transform")).toContain("translate(0 0)");
    rerender(<svg><RollerChain d="M 0 0 L 1270 0 Z" velocity={10} /></svg>);
    expect(container.querySelectorAll(".dt-link")).toHaveLength(100);
  } finally {
    Reflect.deleteProperty(SVGElement.prototype, "getTotalLength");
    Reflect.deleteProperty(SVGElement.prototype, "getPointAtLength");
  }
});

it("laces 36 unique rim holes to two 18-hole flanges with alternating three-cross tangency", () => {
  const { container } = render(<svg><LacedSpokes cx={410} cy={0} rimRadius={320} /></svg>);
  const spokes = Array.from(container.querySelectorAll(".dt-wheel-spoke"));
  expect(spokes).toHaveLength(36);
  expect(container.querySelectorAll(".dt-spoke-nipple")).toHaveLength(36);
  expect(new Set(spokes.map(s => `${s.getAttribute("x2")},${s.getAttribute("y2")}`)).size).toBe(36);
  for (const [side, cls] of [".dt-spokes-far", ".dt-spokes-near"].entries()) {
    const flangeSpokes = Array.from(container.querySelectorAll(`${cls} .dt-wheel-spoke`));
    expect(flangeSpokes).toHaveLength(18);
    expect(new Set(flangeSpokes.map(s => `${Number(s.getAttribute("x1")).toFixed(5)},${Number(s.getAttribute("y1")).toFixed(5)}`)).size).toBe(18);
    flangeSpokes.forEach((s, i) => {
      const hx = Number(s.getAttribute("x1")) - 410;
      const hy = Number(s.getAttribute("y1"));
      const rx = Number(s.getAttribute("x2")) - 410;
      const ry = Number(s.getAttribute("y2"));
      expect(Math.hypot(hx, hy)).toBeCloseTo(side === 0 ? 30 : 28);
      expect(Math.hypot(rx, ry)).toBeCloseTo(320);
      const cross = hx * ry - hy * rx;
      const dot = hx * rx + hy * ry;
      expect(Math.atan2(cross, dot)).toBeCloseTo((i % 2 ? 1 : -1) * Math.PI / 3);
    });
  }
});

it("integrates angular spoke exposures at speed and restores a sharp wheel when stopped", () => {
  const { container, rerender } = render(<svg><LacedSpokes cx={410} cy={0} rimRadius={320} blurDegrees={24} /></svg>);
  const exposures = Array.from(container.querySelectorAll(".dt-spoke-exposure"));
  expect(exposures).toHaveLength(25);
  expect(exposures.reduce((sum, el) => sum + Number(el.getAttribute("opacity")), 0)).toBeCloseTo(1);
  expect(exposures[0].getAttribute("transform")).toContain("410 0)");
  expect(exposures[0].getAttribute("transform")).not.toEqual(exposures[24].getAttribute("transform"));
  rerender(<svg><LacedSpokes cx={410} cy={0} rimRadius={320} blurDegrees={0} /></svg>);
  const sharp = container.querySelectorAll(".dt-spoke-exposure");
  expect(sharp).toHaveLength(1);
  expect(sharp[0].getAttribute("opacity")).toBe("1");
  expect(sharp[0].getAttribute("transform")).toBe("rotate(0 410 0)");
  rerender(<svg><LacedSpokes cx={410} cy={0} rimRadius={320} blurDegrees={1000} /></svg>);
  expect(container.querySelectorAll(".dt-spoke-exposure")).toHaveLength(41);
});

it.each([22, 50, 60])("draws %i rounded belt-pulley pockets", teeth => {
  const d = beltPulleyOutline(teeth, teeth * 11 / (2 * Math.PI), 410, 0);
  expect((d.match(/Q /g) ?? []).length).toBe(teeth * 2);
  expect(d.endsWith(" Z")).toBe(true);
  expect(d).not.toMatch(/NaN|Infinity/);
});

it("renders inward-facing belt teeth at 11 mm pitch with a continuous backing and no chain plates", () => {
  Object.defineProperties(SVGElement.prototype, {
    getTotalLength: { configurable: true, value: () => 1265 },
    getPointAtLength: { configurable: true, value: (length: number) => ({ x: length, y: 0 }) },
  });
  try {
    const { container } = render(<svg><ToothedBelt d="M 0 0 L 1265 0 Z" velocity={0} /></svg>);
    // Odd tooth counts are valid for belts, unlike alternating chain plates.
    expect(container.querySelectorAll(".dt-belt-tooth")).toHaveLength(115);
    expect(container.querySelector(".dt-belt")?.getAttribute("visibility")).toBeNull();
    expect(container.querySelector(".dt-link")).toBeNull();
    const transform = container.querySelectorAll(".dt-belt-tooth")[1].getAttribute("transform")!;
    expect(Number(transform.match(/translate\(([^ ]+)/)![1])).toBeCloseTo(11);
    expect(transform).toContain("rotate(0)");
    expect(container.querySelector(".dt-belt-tooth path")?.getAttribute("d")).toContain("0 4");
  } finally {
    Reflect.deleteProperty(SVGElement.prototype, "getTotalLength");
    Reflect.deleteProperty(SVGElement.prototype, "getPointAtLength");
  }
});
