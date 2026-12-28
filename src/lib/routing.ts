import { ftToLngLat, lngLatToFt, pxToFt } from "@/lib/data/mockPlots";
import type { Compass, Plot } from "@/types/plot";

/**
 * Road network for Kutumb City, traced from the master-plan image (pixel coordinates).
 * Each polyline runs down the centre of a road; points shared between polylines are junctions.
 *   25 ft roads: y=217 (left), y=372, y=532, y=655, and y=185 (top right), x=290 (thin link)
 *   30 ft roads: x=452 (spine through the blocks) and y=841 (bottom of the B block)
 *   35 ft road : x=683 (Block A spine down to the main gate)
 */
type Pt = [number, number]; // image pixels [x, y]

const ROAD_POLYLINES: Pt[][] = [
  // horizontal roads
  [[452, 185], [850, 185]],
  [[55, 217], [290, 217]],
  [[58, 372], [290, 372], [452, 372], [850, 372]],
  [[58, 532], [452, 532], [850, 532]],
  [[58, 655], [452, 655], [850, 655]],
  [[58, 841], [452, 841], [683, 841], [850, 841]],
  // vertical roads
  [[452, 120], [452, 185], [452, 372], [452, 532], [452, 655], [452, 841]],
  [[290, 217], [290, 372]],
  [[683, 841], [683, 1293], [683, 1585]],
];

/** Width in ft of each polyline above (same order). */
const ROAD_WIDTHS_FT = [25, 25, 25, 25, 25, 30, 30, 25, 35];

/** Road centrelines as [north, east] feet with their widths (used to place street trees). */
export const ROAD_LINES_FT: { widthFt: number; points: [number, number][] }[] = ROAD_POLYLINES.map((line, i) => ({
  widthFt: ROAD_WIDTHS_FT[i],
  points: line.map((p) => pxToFt(p[0], p[1])),
}));

export const GATE_ID = "GATE";
const GATE_PX: Pt = [683, 1585];
export const GATE_FT: [number, number] = pxToFt(GATE_PX[0], GATE_PX[1]);

type Ft = [number, number]; // [north, east] feet

interface Segment {
  a: Ft;
  b: Ft;
}

const SEGMENTS: Segment[] = (() => {
  const seen = new Set<string>();
  const out: Segment[] = [];
  for (const line of ROAD_POLYLINES) {
    for (let i = 0; i < line.length - 1; i++) {
      const key = [line[i], line[i + 1]]
        .map((p) => p.join(","))
        .sort()
        .join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ a: pxToFt(...line[i]), b: pxToFt(...line[i + 1]) });
    }
  }
  return out;
})();

const COMPASS_VEC: Record<Compass, Ft> = { North: [1, 0], East: [0, 1], South: [-1, 0], West: [0, -1] };

function dist(a: Ft, b: Ft) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** Closest point on a segment to p, with its position t (0..1) along the segment. */
function project(p: Ft, s: Segment): { point: Ft; t: number; d: number } {
  const dn = s.b[0] - s.a[0];
  const de = s.b[1] - s.a[1];
  const len2 = dn * dn + de * de;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - s.a[0]) * dn + (p[1] - s.a[1]) * de) / len2));
  const point: Ft = [s.a[0] + dn * t, s.a[1] + de * t];
  return { point, t, d: dist(p, point) };
}

interface Access {
  /** where a person stands on the road in front of the plot */
  roadPoint: Ft;
  segIndex: number;
  t: number;
  /** the plot's own centre, used as the start/end of the drawn line */
  origin: Ft;
}

function accessForPoint(front: Ft, origin: Ft): Access {
  let best: { i: number; p: ReturnType<typeof project> } | null = null;
  SEGMENTS.forEach((s, i) => {
    const p = project(front, s);
    if (!best || p.d < best.p.d) best = { i, p };
  });
  const b = best as unknown as { i: number; p: ReturnType<typeof project> };
  return { roadPoint: b.p.point, segIndex: b.i, t: b.p.t, origin };
}

function plotAccess(plot: Plot): Access {
  const pts = plot.coordinates.map(([lng, lat]) => lngLatToFt(lng, lat));
  const ns = pts.map((p) => p[0]);
  const es = pts.map((p) => p[1]);
  const centre: Ft = [ns.reduce((x, y) => x + y, 0) / ns.length, es.reduce((x, y) => x + y, 0) / es.length];
  const vec = COMPASS_VEC[plot.facingDirection as Compass] ?? COMPASS_VEC.East;
  const half = vec[0] !== 0 ? (Math.max(...ns) - Math.min(...ns)) / 2 : (Math.max(...es) - Math.min(...es)) / 2;
  const front: Ft = [centre[0] + vec[0] * half, centre[1] + vec[1] * half];
  return accessForPoint(front, centre);
}

/** The point on the road in front of a plot, as [north, east] feet: the plot's node in the graph. */
export function plotRoadNode(plot: Plot): [number, number] {
  return plotAccess(plot).roadPoint;
}

function gateAccess(): Access {
  const p = pxToFt(...GATE_PX);
  return accessForPoint(p, p);
}

export interface RouteResult {
  coordinates: [number, number][]; // [lng, lat]
  distanceFt: number;
  distanceM: number;
  walkMinutes: number;
  driveSeconds: number;
}

/** Shortest road route between two plots, or between the main gate (GATE_ID) and a plot. */
export function findRoute(from: Plot | typeof GATE_ID, to: Plot | typeof GATE_ID): RouteResult | null {
  const start = from === GATE_ID ? gateAccess() : plotAccess(from);
  const end = to === GATE_ID ? gateAccess() : plotAccess(to);

  // Build the graph: every road segment, split at the two access points.
  const nodes: Ft[] = [];
  const adj: { to: number; w: number }[][] = [];
  const idOf = new Map<string, number>();
  const nodeId = (p: Ft) => {
    const key = `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
    let id = idOf.get(key);
    if (id === undefined) {
      id = nodes.length;
      idOf.set(key, id);
      nodes.push(p);
      adj.push([]);
    }
    return id;
  };
  const connect = (a: number, b: number) => {
    if (a === b) return;
    const w = dist(nodes[a], nodes[b]);
    adj[a].push({ to: b, w });
    adj[b].push({ to: a, w });
  };

  SEGMENTS.forEach((s, i) => {
    const cuts = [start, end].filter((x) => x.segIndex === i).map((x) => ({ t: x.t, p: x.roadPoint }));
    const chain = [{ t: 0, p: s.a }, ...cuts, { t: 1, p: s.b }].sort((x, y) => x.t - y.t);
    for (let k = 0; k < chain.length - 1; k++) connect(nodeId(chain[k].p), nodeId(chain[k + 1].p));
  });

  const src = nodeId(start.roadPoint);
  const dst = nodeId(end.roadPoint);

  // Dijkstra (the graph is tiny)
  const d = new Array<number>(nodes.length).fill(Infinity);
  const prev = new Array<number>(nodes.length).fill(-1);
  const done = new Array<boolean>(nodes.length).fill(false);
  d[src] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && d[i] < Infinity && (u === -1 || d[i] < d[u])) u = i;
    if (u === -1 || u === dst) break;
    done[u] = true;
    for (const e of adj[u]) {
      if (d[u] + e.w < d[e.to]) {
        d[e.to] = d[u] + e.w;
        prev[e.to] = u;
      }
    }
  }
  if (d[dst] === Infinity) return null;

  const path: Ft[] = [];
  for (let n = dst; n !== -1; n = prev[n]) path.push(nodes[n]);
  path.reverse();

  const full: Ft[] = [start.origin, ...path, end.origin];
  let distanceFt = 0;
  for (let i = 0; i < full.length - 1; i++) distanceFt += dist(full[i], full[i + 1]);
  const distanceM = distanceFt * 0.3048;
  return {
    coordinates: full.map(([n, e]) => ftToLngLat(n, e)),
    distanceFt,
    distanceM,
    walkMinutes: distanceM / 1.25 / 60, // walking pace, 4.5 km/h
    driveSeconds: distanceM / 5.5, // about 20 km/h inside the colony
  };
}
