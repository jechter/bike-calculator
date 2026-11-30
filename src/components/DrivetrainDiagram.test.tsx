// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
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
