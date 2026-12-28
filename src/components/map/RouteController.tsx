"use client";

import type * as maplibregl from "maplibre-gl";
import { ArrowRight, Car, Footprints, Route as RouteIcon, Ruler, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { ROUTE_SOURCE_ID } from "@/components/map/TownshipMap";
import { routeFitPadding } from "@/lib/responsive";
import { findRoute, GATE_ID } from "@/lib/routing";
import { useAppStore } from "@/store/useAppStore";
import type { Plot } from "@/types/plot";

const label = (id: string) => (id === GATE_ID ? "Main Gate" : id);

function resolve(id: string, plots: Plot[]): Plot | typeof GATE_ID | null {
  if (id === GATE_ID) return GATE_ID;
  return plots.find((p) => p.plotNumber === id) ?? null;
}

/** The path for a route, or null when either end no longer exists. */
export function resolveRoute(active: { from: string; to: string } | null, plots: Plot[]) {
  if (!active || active.from === active.to) return null;
  const from = resolve(active.from, plots);
  const to = resolve(active.to, plots);
  return from && to ? findRoute(from, to) : null;
}

/** Draws the active route on the map and shows its banner. */
export function RouteController({
  mapRef,
  ready,
  plots,
}: {
  mapRef: React.RefObject<maplibregl.Map | null>;
  ready: boolean;
  plots: Plot[];
}) {
  const active = useAppStore((s) => s.activeRoute);
  const setActive = useAppStore((s) => s.setActiveRoute);

  const route = useMemo(() => resolveRoute(active, plots), [active, plots]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const source = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (!source) return;
    if (!route) {
      source.setData({ type: "FeatureCollection", features: [] });
      return;
    }
    const c = route.coordinates;
    source.setData({
      type: "FeatureCollection",
      features: [
        { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: c } },
        { type: "Feature", properties: { end: "start" }, geometry: { type: "Point", coordinates: c[0] } },
        { type: "Feature", properties: { end: "end" }, geometry: { type: "Point", coordinates: c[c.length - 1] } },
      ],
    });
    const lngs = c.map((p) => p[0]);
    const lats = c.map((p) => p[1]);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      {
        padding: routeFitPadding(),
        maxZoom: 19,
        duration: 1000,
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      },
    );
  }, [route, ready, mapRef]);

  if (!active || !route) return null;

  return (
    <div className="absolute left-3 right-16 top-3 z-30 sm:left-1/2 sm:right-auto sm:top-4 sm:-translate-x-1/2">
      <div className="glass-panel flex items-center gap-2 rounded-2xl border-emerald-500/40 px-3 py-2 text-white sm:gap-4 sm:px-5 sm:py-3">
        <div className="hidden h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-400 sm:flex">
          <RouteIcon size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <span>{label(active.from)}</span>
            <ArrowRight size={12} className="text-slate-400" />
            <span>{label(active.to)}</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px] text-slate-300 sm:flex-nowrap sm:whitespace-nowrap">
            <span className="flex items-center gap-1">
              <Ruler size={12} className="text-amber-400" />
              <strong>
                {Math.round(route.distanceFt)} ft ({Math.round(route.distanceM)} m)
              </strong>
            </span>
            <span className="flex items-center gap-1">
              <Footprints size={12} className="text-sky-400" />
              <strong>{route.walkMinutes.toFixed(1)} min</strong>
            </span>
            <span className="flex items-center gap-1">
              <Car size={12} className="text-emerald-400" />
              <strong>{Math.round(route.driveSeconds)} sec</strong>
            </span>
          </div>
        </div>
        <button
          onClick={() => setActive(null)}
          aria-label="Clear route"
          className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 sm:ml-2 sm:h-7 sm:w-7 text-slate-300 hover:bg-red-500/30 hover:text-red-200"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
