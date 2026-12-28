import { ftToLngLat, lngLatToFt, pxToFt } from "@/lib/data/mockPlots";
import { ROAD_LINES_FT } from "@/lib/routing";
import type { Compass, Plot } from "@/types/plot";

/**
 * Procedural 3D buildings, trees and landmarks, drawn as MapLibre fill-extrusions (no model files).
 * All geometry is built in feet relative to the site anchor and converted to lng/lat at the end.
 * Heights are in metres (what fill-extrusion expects). Extrusions are vertical, so pitched roofs and
 * tree crowns are made of stacked, shrinking tiers.
 */

type Ft = [number, number]; // [north, east]

const WALLS = ["#f8fafc", "#f3eee2", "#ece4d3", "#f6f1e7", "#e6dccb"];
const ROOF = "#9a3412";
const PORCH = "#c8b693";
const BUSH = "#4d7c0f";
const SLAB_H = 0.6; // plot slabs are this tall; everything on a plot stands on them

function ring(points: Ft[]): [number, number][] {
  const r = points.map(([n, e]) => ftToLngLat(n, e));
  r.push(r[0]);
  return r;
}

function feature(points: Ft[], base: number, height: number, color: string, hole?: Ft[]): GeoJSON.Feature {
  return {
    type: "Feature",
    properties: { b: base, h: height, c: color },
    geometry: { type: "Polygon", coordinates: hole ? [ring(points), ring(hole)] : [ring(points)] },
  };
}

function circle(centre: Ft, radiusFt: number, sides = 10): Ft[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return [centre[0] + Math.cos(a) * radiusFt, centre[1] + Math.sin(a) * radiusFt] as Ft;
  });
}

/** Box from image pixels (x0..x1, y0..y1). */
function pxBox(x0: number, y0: number, x1: number, y1: number): Ft[] {
  return [pxToFt(x0, y0), pxToFt(x1, y0), pxToFt(x1, y1), pxToFt(x0, y1)];
}

/** Low-poly tree: trunk plus a crown of three tiers. */
function tree(c: Ft, scale: number): GeoJSON.Feature[] {
  const r = 6.5 * scale;
  const top = 3 * scale;
  return [
    feature(circle(c, 0.9 * scale, 6), 0, top, "#78716c"),
    feature(circle(c, r * 0.72, 8), top, top + 1 * scale, "#5d8434"),
    feature(circle(c, r, 8), top + 1 * scale, top + 3 * scale, "#658c38"),
    feature(circle(c, r * 0.62, 8), top + 3 * scale, top + 4.2 * scale, "#749c44"),
  ];
}

/** Stepped pitched roof over a rectangle given by a local-to-world box function. */
function pitchedRoof(
  box: (u0: number, u1: number, s0: number, s1: number) => Ft[],
  [u0, u1, s0, s1]: [number, number, number, number],
  base: number,
): GeoJSON.Feature[] {
  const out: GeoJSON.Feature[] = [];
  const tiers = 5;
  const run = Math.min(u1 - u0, s1 - s0) / 2;
  for (let t = 0; t < tiers; t++) {
    const inset = (run * t) / tiers - (t === 0 ? 0.8 : 0); // first tier overhangs the walls
    out.push(
      feature(box(u0 + inset, u1 - inset, s0 + inset, s1 - inset), base + t * 0.42, base + (t + 1) * 0.42, ROOF),
    );
  }
  return out;
}

const VEC: Record<Compass, Ft> = { North: [1, 0], East: [0, 1], South: [-1, 0], West: [0, -1] };

/** Maps local plot coordinates (u = in from the front edge, s = along the frontage) to feet. */
function plotFrame(plot: Plot) {
  const pts = plot.coordinates.map(([lng, lat]) => lngLatToFt(lng, lat));
  const ns = pts.map((p) => p[0]);
  const es = pts.map((p) => p[1]);
  const [n0, n1, e0, e1] = [Math.min(...ns), Math.max(...ns), Math.min(...es), Math.max(...es)];
  const v = VEC[plot.facingDirection as Compass] ?? VEC.East;
  const alongN = v[0] !== 0; // the plot's depth axis is north-south
  const [a0, a1, l0, l1] = alongN ? [n0, n1, e0, e1] : [e0, e1, n0, n1];
  const positive = (alongN ? v[0] : v[1]) > 0; // front is at the high end of the depth axis
  const at = (u: number, s: number): Ft => {
    const a = positive ? a1 - u : a0 + u;
    return alongN ? [a, l0 + s] : [l0 + s, a];
  };
  const box = (u0: number, u1: number, s0: number, s1: number): Ft[] => [
    at(u0, s0),
    at(u0, s1),
    at(u1, s1),
    at(u1, s0),
  ];
  return { depth: a1 - a0, width: l1 - l0, box, at };
}

/** A 2-storey villa with a pitched roof, porch and garden bush. */
function villaFor(plot: Plot, index: number): GeoJSON.Feature[] {
  const { depth, width, box, at } = plotFrame(plot);
  if (depth < 28 || width < 18) return [];
  const side = 3.5;
  const front = 10;
  const back = 4;
  const bodyTop = SLAB_H + 6.2;
  return [
    feature(box(front, depth - back, side, width - side), SLAB_H, bodyTop, WALLS[index % WALLS.length]),
    ...pitchedRoof(box, [front, depth - back, side, width - side], bodyTop),
    feature(box(4.5, front, width * 0.18, width * 0.58), SLAB_H, SLAB_H + 2.9, PORCH),
    feature(box(4, front, width * 0.18 - 0.5, width * 0.58 + 0.5), SLAB_H + 2.9, SLAB_H + 3.2, ROOF),
    feature(circle(at(4, width - 3.5), 2, 6), SLAB_H, SLAB_H + 1, BUSH),
  ];
}

/** A commercial block: concrete body with a glass band. */
function commercialFor(plot: Plot): GeoJSON.Feature[] {
  const { depth, width, box } = plotFrame(plot);
  const m = 3;
  const h = plot.dimensions.sqft > 2000 ? 11 : 7.5;
  return [
    feature(box(m, depth - m, m, width - m), SLAB_H, SLAB_H + h, "#e2e8f0"),
    feature(box(m - 0.4, depth - m + 0.4, m - 0.4, width - m + 0.4), SLAB_H + h * 0.25, SLAB_H + h * 0.8, "#38bdf8"),
  ];
}

/** Buildings for the VILLA toggle, only on plots that match the current filters. */
export function buildVillaFeatures(plots: Plot[], matchIds: Set<string>): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  plots.forEach((plot, i) => {
    if (!matchIds.has(plot.id)) return;
    if (plot.zoneType === "Residential") features.push(...villaFor(plot, i));
    else if (plot.zoneType === "Commercial") features.push(...commercialFor(plot));
  });
  return { type: "FeatureCollection", features };
}

/** Always-visible 3D: street trees, park trees and walks, the farmhouse and the main gate arch. */
export function buildSceneryFeatures(): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];

  // Street trees along both sides of every road, kept clear of junctions.
  const spacing = 34;
  const clearOfJunction = 26;
  for (const road of ROAD_LINES_FT) {
    const offset = road.widthFt / 2 - 3;
    for (let i = 0; i < road.points.length - 1; i++) {
      const [a, b] = [road.points[i], road.points[i + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir: Ft = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const normal: Ft = [-dir[1], dir[0]];
      for (let d = clearOfJunction; d <= len - clearOfJunction; d += spacing) {
        for (const sign of [1, -1]) {
          const c: Ft = [a[0] + dir[0] * d + normal[0] * offset * sign, a[1] + dir[1] * d + normal[1] * offset * sign];
          const jitter = ((Math.round(Math.abs(c[0] * 7 + c[1] * 13)) % 5) - 2) * 0.06;
          features.push(...tree(c, 0.62 + jitter));
        }
      }
    }
  }

  // Parks: circular walk and perimeter trees. [x0, y0, x1, y1] in image pixels.
  const parks: [number, number, number, number][] = [
    [58, 675, 152, 825],
    [755, 200, 850, 357],
  ];
  for (const [x0, y0, x1, y1] of parks) {
    const c = pxToFt((x0 + x1) / 2, (y0 + y1) / 2);
    const r = (Math.min(x1 - x0, y1 - y0) * 0.65) / 2;
    features.push(feature(circle(c, r * 0.72, 28), SLAB_H, SLAB_H + 0.1, "#d6d3d1", circle(c, r * 0.48, 28)));
    for (let x = x0 + 8; x <= x1 - 8; x += 26) {
      features.push(...tree(pxToFt(x, y0 + 8), 0.55), ...tree(pxToFt(x, y1 - 8), 0.55));
    }
  }

  // Kutumb City office & farmhouse
  const house = pxBox(335, 175, 405, 265);
  features.push(feature(house, SLAB_H, SLAB_H + 5, "#7c2d12"));
  for (let t = 0; t < 5; t++) {
    const i = t * 6;
    features.push(
      feature(pxBox(335 + i, 175 + i, 405 - i, 265 - i), SLAB_H + 5 + t * 0.5, SLAB_H + 5 + (t + 1) * 0.5, "#57200c"),
    );
  }
  features.push(feature(circle(pxToFt(370, 312), 14, 24), SLAB_H, SLAB_H + 0.25, "#e2e8f0"));

  // Main gate arch across the 35 ft road, between the Office and the Temple
  const [gn, ge] = pxToFt(683, 1452);
  const span = 21;
  const pillar = (n: number): Ft[] => [
    [n - 2, ge - 2],
    [n + 2, ge - 2],
    [n + 2, ge + 2],
    [n - 2, ge + 2],
  ];
  features.push(feature(pillar(gn - span), 0, 7, "#f8fafc"), feature(pillar(gn + span), 0, 7, "#f8fafc"));
  features.push(
    feature(
      [
        [gn - span - 4, ge - 3.5],
        [gn + span + 4, ge - 3.5],
        [gn + span + 4, ge + 3.5],
        [gn - span - 4, ge + 3.5],
      ],
      7,
      8.8,
      "#d97706",
    ),
  );

  return { type: "FeatureCollection", features };
}
