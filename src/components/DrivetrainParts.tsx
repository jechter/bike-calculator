import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";

/** Stylized roller-chain tooth profile: one rounded crown per specified tooth. */
export function sprocketOutline(teeth: number, radius: number, cx = 0, cy = 0) {
  const pitch = 2 * Math.PI / teeth;
  const point = (angle: number, r: number) =>
    `${cx + Math.cos(angle) * r} ${cy + Math.sin(angle) * r}`;
  return Array.from({ length: teeth }, (_, i) => {
    const a = i * pitch;
    return `${i ? "L" : "M"} ${point(a - pitch * 0.5, radius - 3.5)} ` +
      `Q ${point(a - pitch * 0.27, radius - 3.5)} ${point(a - pitch * 0.16, radius + 2.6)} ` +
      `Q ${point(a, radius + 3.5)} ${point(a + pitch * 0.16, radius + 2.6)} ` +
      `Q ${point(a + pitch * 0.27, radius - 3.5)} ${point(a + pitch * 0.5, radius - 3.5)}`;
  }).join(" ") + " Z";
}

/** Rounded synchronous-belt pulley profile at the existing 11 mm pitch line.
 * Unlike roller-chain teeth, the rounded pockets receive the belt's inward teeth. */
export function beltPulleyOutline(teeth: number, radius: number, cx = 0, cy = 0) {
  const pitch = 2 * Math.PI / teeth;
  const point = (angle: number, r: number) =>
    `${cx + Math.cos(angle) * r} ${cy + Math.sin(angle) * r}`;
  return Array.from({ length: teeth }, (_, i) => {
    const a = i * pitch;
    return `${i ? "L" : "M"} ${point(a - pitch * 0.5, radius - 0.5)} ` +
      `L ${point(a - pitch * 0.3, radius - 0.5)} ` +
      `Q ${point(a - pitch * 0.22, radius - 4)} ${point(a, radius - 4)} ` +
      `Q ${point(a + pitch * 0.22, radius - 4)} ${point(a + pitch * 0.3, radius - 0.5)} ` +
      `L ${point(a + pitch * 0.5, radius - 0.5)}`;
  }).join(" ") + " Z";
}

export function ToothedBelt({ d, velocity }: { d: string; velocity: number }) {
  return <RollerChain d={d} velocity={velocity} belt />;
}

/** Shared route renderer for chain plates or belt teeth. Keeping an even
 * number of chain links lets inner/outer plates alternate through the closing joint.
 * SVG geometry is sampled only when the route changes, not on every frame. */
export function RollerChain({ d, velocity, belt = false }: { d: string; velocity: number; belt?: boolean }) {
  const path = useRef<SVGPathElement>(null);
  const links = useRef<SVGGElement>(null);
  const motion = useRef({ velocity, offset: 0 });
  motion.current.velocity = velocity;
  const [route, setRoute] = useState<{ x: number; y: number }[]>([]);
  const [count, setCount] = useState(0);
  useLayoutEffect(() => {
    const el = path.current;
    // Non-browser renderers (including jsdom) do not implement SVG geometry.
    if (!el?.getTotalLength || !el.getPointAtLength) return;
    const length = el.getTotalLength();
    if (!Number.isFinite(length) || length <= 0) return;
    const samples = Math.ceil(length / 1.5);
    setRoute(Array.from({ length: samples }, (_, i) => {
      const p = el.getPointAtLength(i * length / samples);
      return { x: p.x, y: p.y };
    }));
    setCount(belt ? Math.max(4, Math.round(length / 11)) : Math.max(4, Math.round(length / 12.7 / 2) * 2));
    motion.current.offset = 0;
  }, [d, belt]);

  useLayoutEffect(() => {
    if (!route.length || !count) return;
    let raf = 0;
    let last: number | undefined;
    const point = (fraction: number) => {
      const index = ((fraction % 1 + 1) % 1) * route.length;
      const a = route[Math.floor(index)];
      const b = route[(Math.floor(index) + 1) % route.length];
      const t = index % 1;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    };
    const tick = (time: number) => {
      const m = motion.current;
      // Velocity is in links (or belt teeth)/second. Clamp background-tab pauses.
      if (last !== undefined) m.offset = (m.offset + m.velocity * Math.min((time - last) / 1000, 0.1)) % count;
      last = time;
      Array.from(links.current?.children ?? []).forEach((el) => {
        const i = Number(el.getAttribute("data-link-index"));
        const a = point((i + m.offset) / count);
        const b = point((i + 1 + m.offset) / count);
        const behind = belt ? point((i + m.offset - 0.15) / count) : a;
        const ahead = belt ? point((i + m.offset + 0.15) / count) : b;
        const angle = Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180 / Math.PI;
        el.setAttribute("transform", `translate(${a.x} ${a.y}) rotate(${angle}) scale(${belt ? 1 : Math.hypot(b.x - a.x, b.y - a.y) / 12.7} 1)`);
      });
      raf = requestAnimationFrame(tick);
    };
    tick(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [route, count, belt]);

  return <g className={belt ? "dt-toothed-belt" : "dt-roller-chain"}>
    <path ref={path} d={d} className={belt ? "dt-belt" : "dt-chain"} visibility={!belt && route.length ? "hidden" : undefined} />
    <g ref={links}>
      {/* Paint all inner plates first, then outer plates. Route order alone
          incorrectly covers one end of each outer plate with an inner plate. */}
      {Array.from({ length: count }, (_, order) => {
        if (belt) return <g key={order} data-link-index={order} className="dt-belt-tooth">
          {/* Route is clockwise: positive local y points into the loop. */}
          <path d="M -3.4 0 L -2.7 2.8 Q -2.3 4 0 4 Q 2.3 4 2.7 2.8 L 3.4 0 Z" />
        </g>;
        const i = order < count / 2 ? order * 2 : (order - count / 2) * 2 + 1;
        return <g key={i} data-link-index={i} className={i % 2 ? "dt-link dt-link-outer" : "dt-link dt-link-inner"}>
        <path d="M 0 -3.5 C 3 -3.5 3.7 -2.2 6.35 -2.2 S 9.7 -3.5 12.7 -3.5 A 3.5 3.5 0 0 1 12.7 3.5 C 9.7 3.5 9 2.2 6.35 2.2 S 3 3.5 0 3.5 A 3.5 3.5 0 0 1 0 -3.5 Z" />
        <circle r="1.35" className="dt-link-pin" />
        <circle cx="12.7" r="1.35" className="dt-link-pin" />
      </g>; })}
    </g>
  </g>;
}

/** Conventional 36-hole, three-cross rear wheel: 18 spokes per flange,
 * alternating leading/trailing. Three flange-hole intervals = 60° of tangency.
 * The half-hole rim offset leaves the valve between neighboring nipples. */
export function LacedSpokes({ cx, cy, rimRadius, blurDegrees = 0 }: {
  cx: number; cy: number; rimRadius: number; blurDegrees?: number;
}) {
  return <g className="dt-laced-wheel" data-lacing="36-spoke-3-cross">
    <AngularMotionBlur cx={cx} cy={cy} blurDegrees={blurDegrees} exposureClassName="dt-spoke-exposure">
    {[0, 1].map(side => {
      const flangeRadius = side === 0 ? 30 : 28;
      return <g key={side} className={side === 0 ? "dt-spokes-far" : "dt-spokes-near"}>
        <circle cx={cx} cy={cy} r={flangeRadius} className="dt-hub-flange" />
        {Array.from({ length: 18 }, (_, i) => {
          const rimAngle = (2 * i + side + 0.5) * 2 * Math.PI / 36;
          const hubAngle = rimAngle + (i % 2 ? -1 : 1) * Math.PI / 3;
          const hx = cx + flangeRadius * Math.cos(hubAngle);
          const hy = cy + flangeRadius * Math.sin(hubAngle);
          const rx = cx + rimRadius * Math.cos(rimAngle);
          const ry = cy + rimRadius * Math.sin(rimAngle);
          return <g key={i}>
            <line x1={hx} y1={hy} x2={rx} y2={ry} className="dt-wheel-spoke" />
            <circle cx={hx} cy={hy} r={1.4} className="dt-spoke-head" />
            <circle cx={rx} cy={ry} r={1.6} className="dt-spoke-nipple" />
          </g>;
        })}
      </g>;
    })}
    </AngularMotionBlur>
  </g>;
}

/** Reuse the same angular exposure for wheel details such as spokes and valve. */
export function AngularMotionBlur({ cx, cy, blurDegrees = 0, children, exposureClassName = "dt-angular-exposure" }: {
  cx: number; cy: number; blurDegrees?: number; children: ReactNode; exposureClassName?: string;
}) {
  const id = useId();
  // Midpoint shutter samples, normalized to avoid darkening moving details.
  // Cap exposure consistently with the wheel's repeating lacing pattern.
  const angle = Number.isFinite(blurDegrees) ? Math.max(0, Math.min(40, blurDegrees)) : 0;
  const samples = angle < 0.5 ? 1 : Math.ceil(angle) + 1;
  return <g data-blur-degrees={angle}>
    <defs><g id={id}>{children}</g></defs>
    {Array.from({ length: samples }, (_, i) => <use
      key={i}
      href={`#${id}`}
      className={exposureClassName}
      transform={`rotate(${samples === 1 ? 0 : ((i + 0.5) / samples - 0.5) * angle} ${cx} ${cy})`}
      opacity={1 / samples}
    />)}
  </g>;
}
