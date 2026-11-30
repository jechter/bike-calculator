// @vitest-environment jsdom
import { act, render, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AngularMotionBlur, LacedSpokes, RollerChain, ToothedBelt, beltPulleyOutline, sprocketOutline } from "./DrivetrainParts";

vi.mock("../lib/angularBlurRaster", () => ({ blurCanvas: async (canvas: HTMLCanvasElement) => canvas }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it.each([9, 11, 34, 50, 80])("draws exactly %i tooth crowns in a closed outline", (teeth) => {
  const d = sprocketOutline(teeth, teeth * 12.7 / (2 * Math.PI));
  expect((d.match(/Q /g) ?? []).length).toBe(teeth * 3);
  expect(d.endsWith(" Z")).toBe(true);
  expect(d).not.toMatch(/NaN|Infinity/);
});

it("renders an even, alternating loop of plates and pins from SVG route geometry", () => {
  const { container, rerender } = render(<svg><RollerChain d="M 0 0 L 600 0 L 600 35 L 0 35 Z" velocity={0} /></svg>);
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
  rerender(<svg><RollerChain d="M 0 0 L 600 0 L 600 35 L 0 35 Z" velocity={10} /></svg>);
  expect(container.querySelectorAll(".dt-link")).toHaveLength(100);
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

it("keeps a single exposure node at any speed and restores the sharp vector when stopped", () => {
  const { container, rerender } = render(<svg><LacedSpokes cx={410} cy={0} rimRadius={320} blurDegrees={24} /></svg>);
  expect(container.querySelectorAll(".dt-spoke-exposure")).toHaveLength(1);
  expect(container.querySelector("[data-blur-samples]")?.getAttribute("data-blur-samples")).toBe("25");
  // jsdom lacks SVG geometry: use a cheap sharp fallback, not live blur copies.
  expect(container.querySelector("filter")).toBeNull();
  rerender(<svg><LacedSpokes cx={410} cy={0} rimRadius={320} blurDegrees={0} /></svg>);
  expect(container.querySelectorAll(".dt-spoke-exposure")).toHaveLength(1);
  expect(container.querySelector("[data-rasterized]")?.getAttribute("data-rasterized")).toBe("false");
  expect(container.querySelector("[data-blur-samples]")?.getAttribute("data-blur-samples")).toBe("1");
  rerender(<svg><LacedSpokes cx={410} cy={0} rimRadius={320} blurDegrees={1000} /></svg>);
  expect(container.querySelectorAll(".dt-spoke-exposure")).toHaveLength(1);
  expect(container.querySelector("[data-blur-samples]")?.getAttribute("data-blur-samples")).toBe("41");
});

it.each([22, 50, 60])("draws %i rounded belt-pulley pockets", teeth => {
  const d = beltPulleyOutline(teeth, teeth * 11 / (2 * Math.PI), 410, 0);
  expect((d.match(/Q /g) ?? []).length).toBe(teeth * 2);
  expect(d.endsWith(" Z")).toBe(true);
  expect(d).not.toMatch(/NaN|Infinity/);
});

it("renders inward-facing belt teeth at 11 mm pitch with a continuous backing and no chain plates", () => {
  const { container } = render(<svg><ToothedBelt d="M 0 0 L 600 0 L 600 32.5 L 0 32.5 Z" velocity={0} /></svg>);
  // Odd tooth counts are valid for belts, unlike alternating chain plates.
  expect(container.querySelectorAll(".dt-belt-tooth")).toHaveLength(115);
  expect(container.querySelector(".dt-belt")?.getAttribute("visibility")).toBeNull();
  expect(container.querySelector(".dt-link")).toBeNull();
  const transform = container.querySelectorAll(".dt-belt-tooth")[1].getAttribute("transform")!;
  expect(Number(transform.match(/translate\(([^ ]+)/)![1])).toBeCloseTo(11);
  expect(transform).toContain("rotate(0)");
  expect(container.querySelector(".dt-belt-tooth path")?.getAttribute("d")).toContain("0 4");
});

it("never attaches live compositing filters, even for opaque rotating parts", () => {
  const { container, rerender } = render(<svg><AngularMotionBlur cx={0} cy={0} blurDegrees={9} preserveOpacity>
    <circle r={20} />
  </AngularMotionBlur></svg>);
  expect(container.querySelectorAll(".dt-angular-exposure")).toHaveLength(1);
  expect(container.querySelector("filter")).toBeNull();
  rerender(<svg><AngularMotionBlur cx={0} cy={0} blurDegrees={0} preserveOpacity><circle r={20} /></AngularMotionBlur></svg>);
  expect(container.querySelector("filter")).toBeNull();
  expect(container.querySelectorAll(".dt-angular-exposure")).toHaveLength(1);
});

it("keeps blur visible during asynchronous refreshes, reuses recent textures, and pauses immediately", async () => {
  vi.useFakeTimers();
  Object.defineProperties(SVGElement.prototype, {
    getBBox: { configurable: true, value: () => ({ x: -20, y: -20, width: 40, height: 40 }) },
    getScreenCTM: { configurable: true, value: () => ({ a: 1, b: 0 }) },
  });
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  const encode = vi.spyOn(HTMLCanvasElement.prototype, "toBlob");
  vi.stubGlobal("Image", class {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_: string) { this.onload?.(); }
    decode() { return Promise.resolve(); }
  });
  try {
    const view = (angle: number, cx = 0, cy = 0) => <svg><AngularMotionBlur cx={cx} cy={cy} blurDegrees={angle} preserveOpacity><circle cx={cx} cy={cy} r={20} /></AngularMotionBlur></svg>;
    const { container, rerender } = render(view(9));
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
    expect(encode).not.toHaveBeenCalled();
    expect(container.querySelector("use")).toBeNull();
    expect(container.querySelector("filter")).toBeNull();
    expect(drawImage).toHaveBeenCalledTimes(1);
    rerender(view(9));
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(drawImage).toHaveBeenCalledTimes(1);
    rerender(view(18));
    // No sharp vector flash while the replacement is still being prepared.
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
    expect(container.querySelector("use")).toBeNull();
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(drawImage).toHaveBeenCalledTimes(2);
    rerender(view(9));
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(drawImage).toHaveBeenCalledTimes(2); // LRU hit, no re-encode
    const oldX = Number(container.querySelector("foreignObject")!.getAttribute("x"));
    const oldY = Number(container.querySelector("foreignObject")!.getAttribute("y"));
    rerender(view(9, 80, 30));
    // Do not wait for a raster refresh: the retained bitmap must already follow
    // both new pivot coordinates while worker preparation is still pending.
    expect(Number(container.querySelector("foreignObject")!.getAttribute("x"))).toBeCloseTo(oldX + 80);
    expect(Number(container.querySelector("foreignObject")!.getAttribute("y"))).toBeCloseTo(oldY + 30);
    expect(drawImage).toHaveBeenCalledTimes(2);
    rerender(view(0));
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelectorAll("use")).toHaveLength(1);
    expect(container.querySelector("[data-rasterized]")?.getAttribute("data-rasterized")).toBe("false");
  } finally {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(SVGElement.prototype, "getBBox");
    Reflect.deleteProperty(SVGElement.prototype, "getScreenCTM");
  }
});

it("gradually replaces the aliasing chain pattern with gray at speed, and restores links on pause", () => {
  const d = "M 0 0 L 600 0 L 600 35 L 0 35 Z";
  const { container, rerender } = render(<svg><RollerChain d={d} velocity={7.5} /></svg>);
  const opacity = (selector: string) => Number(container.querySelector(selector)!.getAttribute("opacity"));
  expect(opacity(".dt-chain-motion-band")).toBe(0);
  expect(opacity(".dt-chain-details")).toBe(1);
  rerender(<svg><RollerChain d={d} velocity={30} /></svg>);
  expect(opacity(".dt-chain-motion-band")).toBeCloseTo(0.3);
  expect(opacity(".dt-chain-details")).toBeCloseTo(0.7);
  rerender(<svg><RollerChain d={d} velocity={75} /></svg>);
  expect(opacity(".dt-chain-motion-band")).toBeCloseTo(0.6);
  expect(opacity(".dt-chain-details")).toBeCloseTo(0.4);
  rerender(<svg><RollerChain d={d} velocity={-75} /></svg>);
  expect(opacity(".dt-chain-motion-band")).toBeCloseTo(0.6);
  rerender(<svg><RollerChain d={d} velocity={0} /></svg>);
  expect(opacity(".dt-chain-motion-band")).toBe(0);
  expect(opacity(".dt-chain-details")).toBe(1);
  rerender(<svg><ToothedBelt d={d} velocity={75} /></svg>);
  expect(container.querySelector(".dt-chain-motion-band")).toBeNull();
  expect(opacity(".dt-chain-details")).toBeCloseTo(0.4);
  expect(opacity(".dt-belt-motion-band")).toBeCloseTo(0.6);
  expect(container.querySelector(".dt-belt")?.getAttribute("visibility")).toBeNull();
  rerender(<svg><ToothedBelt d={d} velocity={30} /></svg>);
  expect(opacity(".dt-belt-motion-band")).toBeCloseTo(0.3);
  rerender(<svg><ToothedBelt d={d} velocity={7.5} /></svg>);
  expect(opacity(".dt-belt-motion-band")).toBe(0);
  expect(opacity(".dt-chain-details")).toBe(1);
  rerender(<svg><ToothedBelt d={d} velocity={0} /></svg>);
  expect(opacity(".dt-belt-motion-band")).toBe(0);
  expect(opacity(".dt-chain-details")).toBe(1);
});
