import { blurCanvas } from "../lib/angularBlurRaster";
import { sampleDrivetrainRoute } from "../lib/drivetrainRoute";
import { type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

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
 * Route geometry is sampled only when the route changes, not on every frame. */
export function RollerChain({ d, velocity, belt = false }: { d: string; velocity: number; belt?: boolean }) {
  const links = useRef<SVGGElement>(null);
  // Velocity already includes the playback slowdown. Fade out the repeating
  // pattern before it aliases badly at normal display refresh rates; a smooth
  // gray band is a cheap approximation of longitudinal chain/belt motion blur.
  const fade = Math.max(0, Math.min(1, (Math.abs(velocity) - 10) / 40));
  const blend = 0.6 * fade * fade * (3 - 2 * fade);
  const detailVisible = blend < 1;
  const motion = useRef({ velocity, offset: 0, detailVisible });
  motion.current.velocity = velocity;
  motion.current.detailVisible = detailVisible;
  const [route, setRoute] = useState<{ x: number; y: number }[]>([]);
  const [count, setCount] = useState(0);
  useLayoutEffect(() => {
    const { length, points } = sampleDrivetrainRoute(d);
    setRoute(points);
    setCount(belt ? Math.max(4, Math.round(length / 11)) : Math.max(4, Math.round(length / 12.7 / 2) * 2));
    motion.current.offset = 0;
  }, [d, belt]);

  // Belt teeth face into the loop. Keep their motion band inside the belt's
  // existing envelope rather than expanding equally outside the pitch line.
  const motionPath = useMemo(() => {
    if (!belt || !route.length) return d;
    return route.map((point, i) => {
      const before = route[(i + route.length - 1) % route.length];
      const after = route[(i + 1) % route.length];
      const dx = after.x - before.x, dy = after.y - before.y;
      const length = Math.hypot(dx, dy) || 1;
      return `${i ? "L" : "M"} ${point.x - dy / length * 1.25} ${point.y + dx / length * 1.25}`;
    }).join(" ") + " Z";
  }, [belt, route, d]);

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
      // At full blur there is no reason to position invisible link geometry.
      if (m.detailVisible) Array.from(links.current?.children ?? []).forEach((el) => {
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
  }, [route, count, belt, detailVisible]);

  return <g className={belt ? "dt-toothed-belt" : "dt-roller-chain"} data-motion-blend={blend}>
    <path d={d} className={belt ? "dt-belt" : "dt-chain"} visibility={!belt && route.length ? "hidden" : undefined} />
    <path d={motionPath} className={belt ? "dt-belt-motion-band" : "dt-chain-motion-band"} opacity={blend} />
    <g ref={links} className="dt-chain-details" opacity={1 - blend}>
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

/** Bake angular shutter samples once, then rotate one bitmap during playback.
 * Keeping all multi-sample compositing off the animation path is important:
 * live SVG <use> copies and filters otherwise repaint hundreds of shapes/frame. */
export function AngularMotionBlur({ cx, cy, blurDegrees = 0, children, exposureClassName = "dt-angular-exposure", preserveOpacity = false }: {
  cx: number; cy: number; blurDegrees?: number; children: ReactNode; exposureClassName?: string; preserveOpacity?: boolean;
}) {
  const id = useId();
  const source = useRef<SVGGElement>(null);
  const angle = Number.isFinite(blurDegrees) ? Math.max(0, Math.min(40, blurDegrees)) : 0;
  const samples = angle < 0.5 ? 1 : Math.ceil(angle) + 1;
  type Texture = { canvas: HTMLCanvasElement; cx: number; cy: number; x: number; y: number; width: number; height: number; angle: number };
  const [raster, setRaster] = useState<Texture | null>(null);
  const textures = useRef(new Map<string, Texture>());
  const prepared = useRef<{ raw: string; revision: number; shape: string; box: DOMRect } | null>(null);
  const [themeRevision, setThemeRevision] = useState(0);

  useEffect(() => {
    const refresh = () => setThemeRevision(v => v + 1);
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    media?.addEventListener?.("change", refresh);
    return () => {
      observer.disconnect(); media?.removeEventListener?.("change", refresh);
      textures.current.clear();
    };
  }, []);

  useEffect(() => {
    const el = source.current;
    if (samples === 1 || !el?.getBBox) return;
    let cancelled = false;
    let image: HTMLImageElement | undefined;
    // Yield to the next paint without a debounce gap. A prior blurred texture
    // keeps rotating at the new speed until its replacement is ready.
    const timer = window.setTimeout(() => {
      const raw = el.innerHTML;
      let snapshot = prepared.current;
      if (!snapshot || snapshot.raw !== raw || snapshot.revision !== themeRevision) {
        let box: DOMRect;
        try { box = el.getBBox(); } catch { return; }
        if (![box.x, box.y, box.width, box.height].every(Number.isFinite) || !box.width || !box.height) return;
        const clone = el.cloneNode(true) as SVGGElement;
        // Resolve CSS only when geometry/style changes, not on every shift in
        // wheel speed. getComputedStyle across all 36 spokes is expensive.
        const originals = [el, ...Array.from(el.querySelectorAll("*"))];
        const copies = [clone, ...Array.from(clone.querySelectorAll("*"))];
        const properties = ["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "paint-order"];
        originals.forEach((node, i) => {
          const style = getComputedStyle(node);
          properties.forEach(property => (copies[i] as SVGElement).style.setProperty(property, style.getPropertyValue(property)));
        });
        clone.id = "shape";
        snapshot = { raw, revision: themeRevision, box, shape: new XMLSerializer().serializeToString(clone) };
        prepared.current = snapshot;
      }
      const { shape, box } = snapshot;
      const ctm = el.getScreenCTM();
      const scale = Math.max(0.25, Math.min(3, Math.hypot(ctm?.a ?? 1, ctm?.b ?? 0) * Math.min(window.devicePixelRatio || 1, 2)));
      const key = JSON.stringify([shape, cx, cy, angle, preserveOpacity, Math.round(scale * 10)]);
      const cached = textures.current.get(key);
      if (cached) {
        // Small LRU: revisiting recent gears needs no image generation at all.
        textures.current.delete(key); textures.current.set(key, cached);
        setRaster(current => current === cached ? current : cached);
        return;
      }

      // Bound the rotated samples, not the whole circle, so crank textures stay
      // small. Padding includes antialiasing and the widest outlines.
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const exposures = Array.from({ length: samples }, (_, i) => ((i + 0.5) / samples - 0.5) * angle);
      for (const degrees of exposures) {
        const radians = degrees * Math.PI / 180;
        for (const x of [box.x, box.x + box.width]) for (const y of [box.y, box.y + box.height]) {
          const px = cx + (x - cx) * Math.cos(radians) - (y - cy) * Math.sin(radians);
          const py = cy + (x - cx) * Math.sin(radians) + (y - cy) * Math.cos(radians);
          minX = Math.min(minX, px); maxX = Math.max(maxX, px);
          minY = Math.min(minY, py); maxY = Math.max(maxY, py);
        }
      }
      minX -= 5; minY -= 5; maxX += 5; maxY += 5;
      const width = maxX - minX, height = maxY - minY;
      const canvas = document.createElement("canvas");
      // Bound memory/work even on unusually large displays or extreme inputs.
      const resolution = Math.min(scale, 1536 / Math.max(width, height));
      canvas.width = Math.max(1, Math.ceil(width * resolution));
      canvas.height = Math.max(1, Math.ceil(height * resolution));
      const context = canvas.getContext("2d");
      if (!context) return;
      // Only the unblurred vectors are rasterized here. The background worker
      // samples that bitmap, rather than repainting every spoke/tooth per sample.
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="${minX} ${minY} ${width} ${height}">${shape}</svg>`;
      image = new Image();
      image.onload = async () => {
        if (cancelled) return;
        try {
          context.drawImage(image!, 0, 0);
          // Display the canvas directly: PNG encoding (even toBlob) forces a
          // GPU readback on some browsers and stalls frames during shifts.
          const blurred = await blurCanvas(canvas, exposures, (cx - minX) * canvas.width / width, (cy - minY) * canvas.height / height);
          if (cancelled) return;
          const texture = { canvas: blurred, cx, cy, x: minX, y: minY, width, height, angle };
          textures.current.set(key, texture);
          setRaster(texture);
          while (textures.current.size > 4) textures.current.delete(textures.current.keys().next().value!);
        } catch {
          // Retain the last blurred texture if this refresh cannot be generated.
        }
      };
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (image) { image.onload = null; image.onerror = null; }
    };
  }, [children, cx, cy, angle, samples, preserveOpacity, themeRevision]);

  const texture = samples > 1 ? raster : null;
  return <g data-blur-degrees={angle} data-blur-samples={samples} data-rasterized={!!texture}>
    <defs><g ref={source} id={id}>{children}</g></defs>
    {texture ? <foreignObject className={exposureClassName}
      // Translate the cached texture with its pivot while a refreshed texture
      // is pending. Otherwise chainstay/cage movement briefly leaves it behind.
      x={texture.x + cx - texture.cx} y={texture.y + cy - texture.cy} width={texture.width} height={texture.height}>
      <div style={{ width: "100%", height: "100%" }} ref={node => {
        if (node && texture.canvas.parentNode !== node) {
          texture.canvas.style.cssText = "display:block;width:100%;height:100%";
          node.replaceChildren(texture.canvas);
        }
      }} />
    </foreignObject> :
      <use className={exposureClassName} href={`#${id}`} />}
  </g>;
}
