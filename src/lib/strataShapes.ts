/**
 * The wave shapes every layer is drawn with (docs/design.md). Pure maths, so a shape is always
 * the same for the same seed and never jitters between renders.
 */

/** Width every full-bleed drawing uses. Drawings stretch sideways to fit the screen. */
export const STRATA_WIDTH = 430;

export type Point = readonly [x: number, y: number];

/** A crest line across the full width, centred on y = 0. */
export function crestPoints(seed: number, roughness = 1, steps = 16, width = STRATA_WIDTH): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * 13;
    const y = Math.sin(t * 0.62 + seed) * 5 + Math.sin(t * 1.3 + seed * 2) * 2.4;
    return [(i / steps) * width, y * roughness] as const;
  });
}

const f = (n: number) => Number(n.toFixed(2));

/** A smooth curve through the points (Catmull-Rom), starting with "M" or continuing with "L". */
export function smoothLine(points: readonly Point[], start: 'M' | 'L' = 'M'): string {
  if (points.length === 0) return '';
  let d = `${start}${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(
      p2[0] - (p3[0] - p1[0]) / 6
    )} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** Everything below a crest, filled down to `depth`. */
export function filledBelow(points: readonly Point[], depth: number): string {
  if (points.length === 0) return '';
  const last = points[points.length - 1];
  return `${smoothLine(points)} L${f(last[0])} ${f(depth)} L${f(points[0][0])} ${f(depth)} Z`;
}

/** The band between two crests. */
export function between(top: readonly Point[], bottom: readonly Point[]): string {
  if (top.length === 0 || bottom.length === 0) return '';
  return `${smoothLine(top)} ${smoothLine([...bottom].reverse(), 'L')} Z`;
}
