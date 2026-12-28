import { ftToLngLat, lngLatToFt } from "@/lib/data/mockPlots";
import type { Compass, Plot } from "@/types/plot";

const FACING: Record<Compass, [number, number]> = { North: [1, 0], East: [0, 1], South: [-1, 0], West: [0, -1] };

/**
 * New map shape for a plot whose frontage or depth changed. Only this plot moves:
 * the front edge stays on its road, the frontage grows evenly from its middle, and the depth grows
 * away from the road. Sizes change in proportion, because the drawn plan isn't exactly to scale, so
 * a 20% wider plot is drawn 20% wider. Returns null for plots without numeric dimensions.
 */
export function resizedCoordinates(plot: Plot, width: number, length: number): [number, number][] | null {
  const oldW = parseFloat(plot.dimensions.width);
  const oldL = parseFloat(plot.dimensions.length);
  if (!(oldW > 0 && oldL > 0 && width > 0 && length > 0)) return null;

  const pts = plot.coordinates.map(([lng, lat]) => lngLatToFt(lng, lat));
  const ns = pts.map((p) => p[0]);
  const es = pts.map((p) => p[1]);
  let [n0, n1, e0, e1] = [Math.min(...ns), Math.max(...ns), Math.min(...es), Math.max(...es)];

  const facing = FACING[plot.facingDirection as Compass] ?? FACING.East;
  const widthScale = width / oldW;
  const depthScale = length / oldL;
  const middle = (lo: number, hi: number): [number, number] => {
    const mid = (lo + hi) / 2;
    const half = ((hi - lo) / 2) * widthScale;
    return [mid - half, mid + half];
  };
  // Keeps the end of the range nearest the road fixed and moves the far end.
  const fromFront = (lo: number, hi: number, frontIsHigh: boolean): [number, number] => {
    const depth = (hi - lo) * depthScale;
    return frontIsHigh ? [hi - depth, hi] : [lo, lo + depth];
  };

  if (facing[0] !== 0) {
    [n0, n1] = fromFront(n0, n1, facing[0] > 0);
    [e0, e1] = middle(e0, e1);
  } else {
    [e0, e1] = fromFront(e0, e1, facing[1] > 0);
    [n0, n1] = middle(n0, n1);
  }
  return [ftToLngLat(n0, e0), ftToLngLat(n0, e1), ftToLngLat(n1, e1), ftToLngLat(n1, e0)];
}
