// @vitest-environment jsdom
import { render, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RollerChain, sprocketOutline } from "./DrivetrainParts";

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
