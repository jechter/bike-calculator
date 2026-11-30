// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { DrivetrainDiagram } from "./DrivetrainDiagram";

afterEach(cleanup);

it.each([
  { chainrings: [50, 34], mountingRing: 34, isBelt: false },
  { chainrings: [48, 36, 26], mountingRing: 36, isBelt: false },
  { chainrings: [55], mountingRing: 55, isBelt: true },
])("adds ring inner edges and mounts the solid spider to $mountingRing T", ({ chainrings, mountingRing, isBelt }) => {
  const { container } = render(<DrivetrainDiagram
    chainrings={chainrings} cogs={[22]} activeChainring={chainrings[0]} activeCog={22}
    chainstayMm={410} hasDerailleur={false} isBelt={isBelt}
    cadenceRpm={90} speed={30} speedUnit="km/h" wheelCircMm={2111}
  />);
  expect(container.querySelectorAll(".dt-rear-sprocket")).toHaveLength(1);
  expect(container.querySelector(".dt-rear-sprocket")?.getAttribute("data-teeth")).toBe("22");
  const innerEdges = Array.from(container.querySelectorAll(".dt-chainring-inner"));
  expect(innerEdges).toHaveLength(chainrings.length);
  const pitch = isBelt ? 11 : 12.7;
  for (const edge of innerEdges) {
    const teeth = Number(edge.getAttribute("data-teeth"));
    expect(Number(edge.getAttribute("r"))).toBeCloseTo(teeth * pitch / (2 * Math.PI) - 10);
  }
  const arms = Array.from(container.querySelectorAll(".dt-spider"));
  expect(arms).toHaveLength(4);
  const mountingRadius = mountingRing * pitch / (2 * Math.PI) - 10;
  arms.forEach(arm => expect(Number(arm.getAttribute("width"))).toBeCloseTo(mountingRadius + 4));
  const bolts = Array.from(container.querySelectorAll(".dt-chainring-bolt .dt-bolt-head"));
  expect(bolts).toHaveLength(4);
  bolts.forEach(bolt => expect(Math.hypot(Number(bolt.getAttribute("cx")), Number(bolt.getAttribute("cy")))).toBeCloseTo(mountingRadius - 2.25));
  const crank = container.querySelector(".dt-crank")!;
  expect(crank.getAttribute("fill-rule")).toBe("evenodd");
  expect((crank.getAttribute("d")!.match(/M /g) ?? []).length).toBe(2);
  const ringBands = Array.from(container.querySelectorAll(".dt-chainring"));
  expect(ringBands).toHaveLength(chainrings.length);
  ringBands.forEach(band => {
    expect(band.getAttribute("fill-rule")).toBe("evenodd");
    expect((band.getAttribute("d")!.match(/M /g) ?? []).length).toBe(2);
  });
  expect(container.querySelector(".dt-crank-screw")?.getAttribute("r")).toBe("10");
});

it.each([26, 36, 48])("layers only chainrings larger than the selected %i T ring in front of the chain", activeChainring => {
  const { container } = render(<DrivetrainDiagram
    chainrings={[48, 36, 26]} cogs={[22]} activeChainring={activeChainring} activeCog={22}
    chainstayMm={410} hasDerailleur cadenceRpm={90} speed={30} speedUnit="km/h" wheelCircMm={2111}
  />);
  const chain = container.querySelector(".dt-roller-chain")!;
  const rings = Array.from(container.querySelectorAll(".dt-chainring"));
  expect(rings).toHaveLength(3);
  for (const ring of rings) {
    const teeth = Number(ring.getAttribute("data-teeth"));
    // DOCUMENT_POSITION_FOLLOWING means the chain is painted after the ring.
    expect(!!(ring.compareDocumentPosition(chain) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(teeth <= activeChainring);
    expect(!!ring.closest(".dt-chainrings-front")).toBe(teeth > activeChainring);
  }
  expect(container.querySelectorAll(".dt-chainring-bolt")).toHaveLength(4);
  // In particular, the middle-ring spider on a triple must cover the chain
  // running around the smallest ring. This applies to its blurred layer too.
  for (const part of container.querySelectorAll(".dt-spider, .dt-chainring-bolt")) {
    expect(part.closest(".dt-chainrings-front")).not.toBeNull();
    expect(!!(chain.compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  }
});

it.each([false, true])("blurs every rotating part at its own speed (gearbox: %s), then clears blur on pause", isGearbox => {
  const { container, getByRole } = render(<DrivetrainDiagram
    chainrings={[50, 34]} cogs={[17]} activeChainring={50} activeCog={17}
    chainstayMm={410} hasDerailleur cadenceRpm={90} speed={30} speedUnit="km/h" wheelCircMm={2111}
    hubRatio={2} isGearbox={isGearbox}
  />);
  fireEvent.click(getByRole("radio", { name: "Realtime" }));
  const angle = (part: string) => Number(container.querySelector(`.dt-${part}-exposure`)!.closest("[data-blur-degrees]")!.getAttribute("data-blur-degrees"));
  expect(angle("crank")).toBeCloseTo(9);
  expect(angle("chainring")).toBeCloseTo(isGearbox ? 18 : 9);
  expect(angle("cassette")).toBeCloseTo(Math.min(40, (isGearbox ? 18 : 9) * 50 / 17));
  expect(angle("jockey")).toBe(40);
  fireEvent.click(getByRole("radio", { name: "Paused" }));
  for (const part of ["crank", "chainring", "cassette", "jockey"]) expect(angle(part)).toBe(0);
  expect(container.querySelectorAll("filter")).toHaveLength(0);
});

it("ends spokes and valve at the rim inside a correctly sized 700x28C tire", () => {
  const { container } = render(<DrivetrainDiagram
    chainrings={[50, 34]} cogs={[17]} activeChainring={50} activeCog={17}
    chainstayMm={410} hasDerailleur cadenceRpm={90} speed={30} speedUnit="km/h"
    wheelCircMm={2130} tireSize="700x28C"
  />);
  expect(container.querySelector(".dt-tire-outline")?.getAttribute("r")).toBe("339");
  expect(container.querySelector(".dt-rim")?.getAttribute("r")).toBe("311");
  expect(container.querySelector(".dt-rim-inner")?.getAttribute("r")).toBe("291");
  const tire = container.querySelector(".dt-tire") as SVGCircleElement;
  expect(Number(tire.getAttribute("r")) + Number(tire.style.strokeWidth) / 2).toBe(339);
  expect(Number(tire.getAttribute("r")) - Number(tire.style.strokeWidth) / 2).toBe(311);
  for (const spoke of container.querySelectorAll(".dt-wheel-spoke")) {
    expect(Math.hypot(Number(spoke.getAttribute("x2")) - 410, Number(spoke.getAttribute("y2")))).toBeCloseTo(291);
  }
  const valveNut = container.querySelector("circle.dt-valve")!;
  expect(Math.hypot(Number(valveNut.getAttribute("cx")) - 410, Number(valveNut.getAttribute("cy")))).toBeCloseTo(291);
});

it("updates rear wheel, cassette and pulley rotation pivots before painting a chainstay change", () => {
  const view = (chainstayMm: number) => <DrivetrainDiagram
    chainrings={[48, 36, 26]} cogs={[22]} activeChainring={26} activeCog={22}
    chainstayMm={chainstayMm} hasDerailleur cadenceRpm={90} speed={30} speedUnit="km/h" wheelCircMm={2111}
  />;
  const { container, rerender } = render(view(410));
  const previous = container.querySelector(".dt-rear-sprocket")!.closest("g[transform]")!.getAttribute("transform");
  rerender(view(470));
  const cassette = container.querySelector(".dt-rear-sprocket")!.closest("g[transform]")!;
  expect(cassette.getAttribute("transform")).toBe("rotate(0 470 0)");
  expect(cassette.getAttribute("transform")).not.toBe(previous);
  for (const wheel of container.querySelectorAll(".dt-jockey-wheel")) {
    const axle = wheel.parentElement!.querySelector("circle.dt-hub")!;
    expect(wheel.getAttribute("transform")).toBe(`rotate(0 ${axle.getAttribute("cx")} ${axle.getAttribute("cy")})`);
  }
  const wheel = container.querySelector(".dt-tire")!.parentElement!;
  expect(wheel.getAttribute("transform")).toBe("rotate(0 470 0)");
});
