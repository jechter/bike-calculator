type Point = { x: number; y: number };
type Segment = { length: number; point: (fraction: number) => Point };

/** Sample our M/L/circular-A/Z drivetrain routes analytically. Calling the DOM's
 * getPointAtLength hundreds of times per shift repeatedly walks the SVG path and
 * can block animation for >100 ms. These line/arc samples take a single pass. */
export function sampleDrivetrainRoute(d: string, spacing = 1.5) {
  const tokens = d.match(/[MLAZ]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi) ?? [];
  let i = 0;
  let current: Point = { x: 0, y: 0 }, start = current;
  const segments: Segment[] = [];
  const number = () => Number(tokens[i++]);
  const line = (end: Point) => {
    const a = current;
    segments.push({ length: Math.hypot(end.x - a.x, end.y - a.y), point: t => ({ x: a.x + (end.x - a.x) * t, y: a.y + (end.y - a.y) * t }) });
    current = end;
  };
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === "M") { current = { x: number(), y: number() }; start = current; }
    else if (command === "L") line({ x: number(), y: number() });
    else if (command === "Z") line(start);
    else if (command === "A") {
      const rx = number(), ry = number();
      number(); // rotation is immaterial for our circular arcs
      const large = number(), sweep = number();
      const end = { x: number(), y: number() };
      const dx = (current.x - end.x) / 2, dy = (current.y - end.y) / 2;
      const halfDistanceSquared = dx * dx + dy * dy;
      if (!halfDistanceSquared || !rx || !ry) { line(end); continue; }
      // SVG scales a radius up if roundoff puts its endpoints outside the circle.
      const radius = Math.max(Math.abs(rx), Math.abs(ry), Math.sqrt(halfDistanceSquared));
      const factor = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (radius * radius - halfDistanceSquared) / halfDistanceSquared));
      const center = { x: (current.x + end.x) / 2 + factor * dy, y: (current.y + end.y) / 2 - factor * dx };
      const angle = Math.atan2(current.y - center.y, current.x - center.x);
      let span = Math.atan2(end.y - center.y, end.x - center.x) - angle;
      if (sweep && span < 0) span += 2 * Math.PI;
      if (!sweep && span > 0) span -= 2 * Math.PI;
      segments.push({ length: Math.abs(span) * radius, point: t => ({ x: center.x + radius * Math.cos(angle + span * t), y: center.y + radius * Math.sin(angle + span * t) }) });
      current = end;
    } else return { length: 0, points: [] as Point[] };
  }
  const length = segments.reduce((sum, segment) => sum + segment.length, 0);
  if (!Number.isFinite(length) || length <= 0) return { length: 0, points: [] as Point[] };
  const count = Math.min(8192, Math.ceil(length / spacing));
  let segmentIndex = 0, offset = 0;
  const points = Array.from({ length: count }, (_, sample) => {
    const distance = sample * length / count;
    while (segmentIndex < segments.length - 1 && distance >= offset + segments[segmentIndex].length) offset += segments[segmentIndex++].length;
    const segment = segments[segmentIndex];
    return segment.point(segment.length ? (distance - offset) / segment.length : 0);
  });
  return { length, points };
}
