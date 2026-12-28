import { ftToLngLat, lngLatToFt } from "@/lib/data/mockPlots";
import { GATE_FT, plotRoadNode, ROAD_LINES_FT } from "@/lib/routing";
import type { Compass, Plot } from "@/types/plot";

/**
 * Crisp vector versions of everything the master-plan picture used to provide, so the map stays
 * sharp at any zoom: road surfaces, road centre lines + names, the main gate, and the
 * highlighted-plot overlay (dashed outline, edge dimensions, info text).
 */

type Ft = [number, number]; // [north, east]

const ll = (p: Ft) => ftToLngLat(p[0], p[1]);

/** Road surfaces as polygons (slightly wider than nominal so they meet the plot edges). */
export function buildRoadSurfaces(): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const road of ROAD_LINES_FT) {
    const half = road.widthFt / 2 + 2;
    for (let i = 0; i < road.points.length - 1; i++) {
      const [a, b] = [road.points[i], road.points[i + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir: Ft = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const nrm: Ft = [-dir[1], dir[0]];
      const corners: Ft[] = [
        [a[0] + nrm[0] * half, a[1] + nrm[1] * half],
        [b[0] + nrm[0] * half, b[1] + nrm[1] * half],
        [b[0] - nrm[0] * half, b[1] - nrm[1] * half],
        [a[0] - nrm[0] * half, a[1] - nrm[1] * half],
      ];
      const ring = corners.map(ll);
      ring.push(ring[0]);
      features.push({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } });
    }
  }
  return { type: "FeatureCollection", features };
}

/** Road centre lines (dashed marking + road-name labels) and the main gate marker. */
export function buildRoadLines(): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = ROAD_LINES_FT.map((road) => ({
    type: "Feature",
    properties: { label: `${road.widthFt} FEET WIDE ROAD` },
    geometry: { type: "LineString", coordinates: road.points.map(ll) },
  }));
  features.push({
    type: "Feature",
    properties: { gate: true, label: "MAIN GATE" },
    geometry: { type: "Point", coordinates: ll(GATE_FT) },
  });
  return { type: "FeatureCollection", features };
}

/** Routing graph dots for the Nodes button: every junction, plus each plot's node on its road. */
export function buildRoadNodes(plots: Plot[]): GeoJSON.FeatureCollection {
  const seen = new Set<string>();
  const features: GeoJSON.Feature[] = [];
  const add = (p: Ft, kind: string) => {
    const key = `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    if (seen.has(key)) return;
    seen.add(key);
    features.push({ type: "Feature", properties: { kind }, geometry: { type: "Point", coordinates: ll(p) } });
  };
  for (const road of ROAD_LINES_FT) road.points.forEach((p) => add(p, "junction"));
  for (const plot of plots) add(plotRoadNode(plot), "plot");
  return { type: "FeatureCollection", features };
}

// ---- selected plot ---------------------------------------------------------------------------

const VEC: Record<Compass, Ft> = { North: [1, 0], East: [0, 1], South: [-1, 0], West: [0, -1] };

function feetInches(ft: number): string {
  let whole = Math.floor(ft);
  let inches = Math.round((ft - whole) * 12);
  if (inches === 12) {
    whole += 1;
    inches = 0;
  }
  return `${whole}' ${inches}"`;
}

const num = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

/**
 * Highlight overlay for one plot: filled shape, dashed outline, dimensions on each edge and an
 * info block in the middle (number, yd², ft², built-up / configuration).
 */
export function buildSelection(plot: Plot | null): GeoJSON.FeatureCollection {
  if (!plot) return { type: "FeatureCollection", features: [] };

  const pts = plot.coordinates.map(([lng, lat]) => lngLatToFt(lng, lat));
  const ns = pts.map((p) => p[0]);
  const es = pts.map((p) => p[1]);
  const n0 = Math.min(...ns);
  const n1 = Math.max(...ns);
  const e0 = Math.min(...es);
  const e1 = Math.max(...es);
  const centre: Ft = [(n0 + n1) / 2, (e0 + e1) / 2];

  // The plot's declared frontage runs along the road; depth runs away from it.
  const front = VEC[plot.facingDirection as Compass] ?? VEC.East;
  const depthAlongNorth = front[0] !== 0;
  const declaredW = parseFloat(plot.dimensions.width);
  const declaredL = parseFloat(plot.dimensions.length);
  const northExtent = Number.isFinite(depthAlongNorth ? declaredL : declaredW)
    ? depthAlongNorth
      ? declaredL
      : declaredW
    : n1 - n0;
  const eastExtent = Number.isFinite(depthAlongNorth ? declaredW : declaredL)
    ? depthAlongNorth
      ? declaredW
      : declaredL
    : e1 - e0;

  const ring = plot.coordinates.map((c) => c);
  ring.push(ring[0]);

  const features: GeoJSON.Feature[] = [
    { type: "Feature", properties: { kind: "area" }, geometry: { type: "Polygon", coordinates: [ring] } },
    { type: "Feature", properties: { kind: "outline" }, geometry: { type: "LineString", coordinates: ring } },
  ];

  const edges: { mid: Ft; text: string; angle: number }[] = [
    { mid: [n0, centre[1]], text: feetInches(eastExtent), angle: 0 },
    { mid: [n1, centre[1]], text: feetInches(eastExtent), angle: 0 },
    { mid: [centre[0], e0], text: feetInches(northExtent), angle: -90 },
    { mid: [centre[0], e1], text: feetInches(northExtent), angle: -90 },
  ];
  for (const e of edges) {
    features.push({
      type: "Feature",
      properties: { kind: "dim", text: e.text, angle: e.angle },
      geometry: { type: "Point", coordinates: ll(e.mid) },
    });
  }

  features.push({
    type: "Feature",
    properties: {
      kind: "info",
      angle: -90,
      num: plot.plotNumber,
      yd: `${num(plot.dimensions.sqyd)} yd²`,
      ft: `${num(plot.dimensions.sqft)} ft²`,
      ba: plot.builtUpArea !== "N/A" ? `B.A.: ${plot.builtUpArea} / ${plot.recommendedConfig}` : plot.recommendedConfig,
    },
    geometry: { type: "Point", coordinates: ll(centre) },
  });

  return { type: "FeatureCollection", features };
}
