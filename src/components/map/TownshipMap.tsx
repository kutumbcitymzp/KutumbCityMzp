"use client";

import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { applySiteDimming, basemapStyle, googleCopyright, loadBasemap } from "@/lib/basemap";
import { NEARBY_PLACES } from "@/lib/data/nearbyPlaces";
import { plotsToGeoJSON } from "@/lib/geo";
import { homePadding, homeZoom, isPhone } from "@/lib/responsive";
import { buildRoadLines, buildRoadNodes, buildRoadSurfaces, buildSelection } from "@/lib/siteVector";
import { buildSceneryFeatures, buildVillaFeatures } from "@/lib/villas";
import type { ColorMode } from "@/lib/plotFilters";
import { useAppStore } from "@/store/useAppStore";
import type { Plot } from "@/types/plot";

// The bundler relocates MapLibre, so its automatic worker lookup fails and no GeoJSON layer renders.
// scripts/copy-maplibre-worker.mjs puts the worker in public/.
maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

const SOURCE_ID = "plots";
const FILL_LAYER_ID = "plots-fill";
const OUTLINE_LAYER_ID = "plots-outline";
const SLAB_LAYER_ID = "plots-slab";
const NUMBER_LAYER_ID = "plots-number";
const AREA_NAME_LAYER_ID = "plots-area-name";
export const ROUTE_SOURCE_ID = "route";
const ROADS_SOURCE_ID = "road-surfaces";
const ROAD_LINES_SOURCE_ID = "road-lines";
const SELECTION_SOURCE_ID = "selection";
const VILLA_SOURCE_ID = "villas";
const TREE_SOURCE_ID = "trees";
const VILLA_LAYER_ID = "villas-3d";
const TREE_LAYER_ID = "trees-3d";

const NODES_SOURCE_ID = "road-nodes";
const LABEL_LAYERS = [NUMBER_LAYER_ID, AREA_NAME_LAYER_ID, "road-name"];
const NODE_LAYERS = ["node-lines", "node-dots"];

/** Home view: tilted, turned so the plan reads as drawn (its top is west, the gate at the bottom). */
export const HOME_VIEW = { zoom: 17.55, pitch: 56, bearing: -90 };

const FONT = ["Noto Sans Bold"];
const EMPTY_FC: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

let sceneryCache: GeoJSON.FeatureCollection | null = null;

/** Show/hide the 3D buildings and refresh their data. They are only built while visible. */
function applyVillas(map: maplibregl.Map | null | undefined, plots: Plot[], matchIds: Set<string>, show: boolean) {
  if (!map || !map.getLayer(VILLA_LAYER_ID)) return;
  map.setLayoutProperty(VILLA_LAYER_ID, "visibility", show ? "visible" : "none");
  if (!show) return;
  (map.getSource(VILLA_SOURCE_ID) as maplibregl.GeoJSONSource).setData(buildVillaFeatures(plots, matchIds));
}

/** Labels (right-hand button) and the road graph (Nodes button). */
function applyOverlays(map: maplibregl.Map | null | undefined, plots: Plot[], labels: boolean, nodes: boolean) {
  if (!map || !map.getLayer("node-dots")) return;
  for (const id of LABEL_LAYERS) map.setLayoutProperty(id, "visibility", labels ? "visible" : "none");
  for (const id of NODE_LAYERS) map.setLayoutProperty(id, "visibility", nodes ? "visible" : "none");
  if (nodes) (map.getSource(NODES_SOURCE_ID) as maplibregl.GeoJSONSource).setData(buildRoadNodes(plots));
}

/** Highlight the selected plot and hide its plain number label (the info block replaces it). */
function applySelection(map: maplibregl.Map | null | undefined, plot: Plot | null) {
  if (!map || !map.getSource(SELECTION_SOURCE_ID)) return;
  (map.getSource(SELECTION_SOURCE_ID) as maplibregl.GeoJSONSource).setData(buildSelection(plot));
  map.setFilter(NUMBER_LAYER_ID, [
    "all",
    ["==", ["get", "named"], false],
    ["!=", ["get", "id"], plot?.id ?? ""],
  ]);
}

const PIN_SVG =
  '<svg width="26" height="34" viewBox="0 0 26 34" aria-hidden="true"><path d="M13 33C13 33 25 20.5 25 13A12 12 0 1 0 1 13C1 20.5 13 33 13 33Z" fill="rgba(70,70,74,0.9)" stroke="rgba(255,255,255,0.75)" stroke-width="1.5"/><circle cx="13" cy="13" r="5" fill="rgba(255,255,255,0.85)"/></svg>';

/**
 * Nearby place labels. These are DOM markers, not map text layers, because the browser shapes
 * Devanagari correctly and MapLibre's glyph text does not. They stay upright when the map tilts.
 */
function addNearbyPlaces(map: maplibregl.Map) {
  for (const place of NEARBY_PLACES) {
    if (place.overSite) continue;
    const el = document.createElement("div");
    el.className = "nearby-place";

    const label = document.createElement("div");
    label.className = "nearby-place-label";
    const name = document.createElement("div");
    name.textContent = place.name;
    label.appendChild(name);
    if (place.nameHi) {
      const hi = document.createElement("div");
      hi.className = "nearby-place-hi";
      hi.textContent = place.nameHi;
      label.appendChild(hi);
    }

    if (place.kind === "place") {
      const pin = document.createElement("div");
      pin.className = "nearby-place-pin";
      pin.innerHTML = PIN_SVG;
      el.appendChild(pin);
    } else {
      el.classList.add("nearby-place-road");
    }
    el.appendChild(label);

    new maplibregl.Marker({ element: el, anchor: place.kind === "place" ? "bottom" : "center" })
      .setLngLat([place.lng, place.lat])
      .addTo(map);
  }
}

interface TownshipMapProps {
  plots: Plot[];
  matchIds: Set<string>;
  colorMode: ColorMode;
  showVillas: boolean;
  showLabels: boolean;
  showNodes: boolean;
  selectedPlot: Plot | null;
  center: [number, number];
  onSelectPlot: (id: string) => void;
  onMapReady: (map: maplibregl.Map) => void;
}

export function TownshipMap({
  plots,
  matchIds,
  colorMode,
  showVillas,
  showLabels,
  showNodes,
  selectedPlot,
  center,
  onSelectPlot,
  onMapReady,
}: TownshipMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const onSelectPlotRef = useRef(onSelectPlot);
  const [googleCredit, setGoogleCredit] = useState<string | null>(null);
  const [mapState, setMapState] = useState<"loading" | "ready" | "failed">("loading");
  const dataRef = useRef({ plots, matchIds, colorMode, showVillas, showLabels, showNodes, selectedPlot });

  useEffect(() => {
    onSelectPlotRef.current = onSelectPlot;
  }, [onSelectPlot]);

  useEffect(() => {
    dataRef.current = { plots, matchIds, colorMode, showVillas, showLabels, showNodes, selectedPlot };
    const map = mapRef.current;
    const source = map?.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    source?.setData(plotsToGeoJSON(plots, colorMode, matchIds));
    applyVillas(map, plots, matchIds, showVillas);
    applyOverlays(map, plots, showLabels, showNodes);
    applySelection(map, selectedPlot);
  }, [plots, matchIds, colorMode, showVillas, showLabels, showNodes, selectedPlot]);

  useEffect(() => {
    let cancelled = false;
    let map: maplibregl.Map | null = null;
    let pulseFrame = 0;
    let creditTimer = 0;

    void loadBasemap().then((basemap) => {
    if (cancelled || !containerRef.current || mapRef.current) return;

    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({
        container: containerRef.current,
        style: basemapStyle(basemap),
        center,
        ...HOME_VIEW,
        zoom: homeZoom(HOME_VIEW.zoom),
        maxZoom: 22,
        attributionControl: false,
      });
    } catch (err) {
      console.error("Map could not start:", err); // usually WebGL is off or unsupported
      setMapState("failed");
      return;
    }
    map = m;
    mapRef.current = m;
    if (basemap.kind === "google") {
      // Google requires its name and the copyright for the current view to be on the map.
      const refreshCredit = () => {
        window.clearTimeout(creditTimer);
        creditTimer = window.setTimeout(() => {
          googleCopyright(basemap, m)
            .then((text) => setGoogleCredit(text))
            .catch(() => setGoogleCredit(""));
        }, 400);
      };
      m.on("moveend", refreshCredit);
      refreshCredit();
    } else {
      // Credits for the imagery (from the source) and the place data. Required by both providers.
      m.addControl(
        new maplibregl.AttributionControl({
          compact: true,
          customAttribution: "Places © OpenStreetMap contributors",
        }),
        "bottom-left",
      );
      // Phones start with the credits folded behind their (i) button, or they wrap under the controls.
      if (isPhone()) {
        containerRef.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      }
    }
    m.on("move", () => applySiteDimming(m));
    m.setPadding(homePadding());
    // Nearby place names hide when zoomed far out, leaving only their pins.
    const updateFar = () => containerRef.current?.classList.toggle("map-far", m.getZoom() < 15.5);
    m.on("zoom", updateFar);
    updateFar();

    // A failed satellite tile only leaves a gap in the imagery, so it is a warning. Left unhandled,
    // MapLibre logs each one as an error, which raises the Next.js error overlay over the m.
    m.on("error", ({ error }) => {
      if (/Failed to fetch|AJAXError|\b404\b/.test(error?.message ?? "")) {
        console.warn("Map resource failed to load:", error.message);
      } else {
        console.error(error);
      }
    });

    // Not "load": that waits for every satellite tile, so slow imagery would hold back the plots.
    m.once("style.load", () => {
      const d = dataRef.current;

      // ---- ground: road surfaces + markings (vector, so they stay sharp at any zoom) ----
      m.addSource(ROADS_SOURCE_ID, { type: "geojson", data: buildRoadSurfaces() });
      m.addLayer({
        id: "road-surface",
        type: "fill",
        source: ROADS_SOURCE_ID,
        paint: { "fill-color": "#2b2b2d", "fill-opacity": 0.96 },
      });
      m.addSource(ROAD_LINES_SOURCE_ID, { type: "geojson", data: buildRoadLines() });
      m.addLayer({
        id: "road-centre",
        type: "line",
        source: ROAD_LINES_SOURCE_ID,
        filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": "#d9d9d9", "line-width": 1, "line-opacity": 0.7, "line-dasharray": [6, 6] },
      });

      // ---- plots ----
      m.addSource(SOURCE_ID, {
        type: "geojson",
        data: plotsToGeoJSON(d.plots, d.colorMode, d.matchIds),
      });
      m.addLayer({
        id: FILL_LAYER_ID,
        type: "fill",
        source: SOURCE_ID,
        paint: { "fill-color": ["get", "color"], "fill-opacity": ["get", "fillOpacity"] },
      });
      m.addLayer({
        id: SLAB_LAYER_ID,
        type: "fill-extrusion",
        source: SOURCE_ID,
        filter: ["==", ["get", "raised"], true],
        paint: {
          "fill-extrusion-color": ["get", "color"],
          "fill-extrusion-height": 0.6,
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 1,
        },
      });

      // Plot boundaries go above the slabs, or the slabs hide them.
      m.addLayer({
        id: OUTLINE_LAYER_ID,
        type: "line",
        source: SOURCE_ID,
        paint: { "line-color": "#1e242b", "line-opacity": ["get", "lineOpacity"], "line-width": 1.2 },
      });

      // ---- labels lie flat on the ground, along each plot's long side ----
      const flat = {
        "text-rotation-alignment": "map",
        "text-pitch-alignment": "map",
        "text-allow-overlap": true,
        "text-ignore-placement": true,
        "text-font": FONT,
      } as const;

      m.addLayer({
        id: NUMBER_LAYER_ID,
        type: "symbol",
        source: SOURCE_ID,
        minzoom: 17,
        filter: ["==", ["get", "named"], false],
        layout: {
          ...flat,
          // -90 reads north, which is left to right on the plan and in the home view
          "text-rotate": -90,
          "text-field": ["get", "plotNumber"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 17, 7, 19, 14, 21, 26],
        },
        paint: {
          "text-color": "#1c1c1c",
          "text-opacity": ["case", ["get", "match"], 0.9, 0.3],
        },
      });
      // Parks, courts, commercial plots: area names
      m.addLayer({
        id: AREA_NAME_LAYER_ID,
        type: "symbol",
        source: SOURCE_ID,
        minzoom: 17,
        filter: ["==", ["get", "named"], true],
        layout: {
          ...flat,
          "text-rotate": ["get", "labelAngle"],
          "text-field": ["get", "name"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 17, 7, 19, 13, 21, 22],
          "text-letter-spacing": 0.08,
          "text-max-width": 8,
        },
        paint: {
          "text-color": "#f1f1f1",
          "text-halo-color": "rgba(0,0,0,0.55)",
          "text-halo-width": 1.2,
          "text-opacity": ["step", ["zoom"], ["case", ["get", "large"], 1, 0], 18.5, 1],
        },
      });
      // Road names along the road centre lines
      m.addLayer({
        id: "road-name",
        type: "symbol",
        source: ROAD_LINES_SOURCE_ID,
        minzoom: 17.5,
        filter: ["==", ["geometry-type"], "LineString"],
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 260,
          "text-field": ["get", "label"],
          "text-font": FONT,
          "text-size": ["interpolate", ["linear"], ["zoom"], 17.5, 8, 20, 15],
          "text-letter-spacing": 0.12,
          "text-pitch-alignment": "map",
          "text-rotation-alignment": "map",
        },
        paint: { "text-color": "#cfcfcf", "text-halo-color": "rgba(0,0,0,0.6)", "text-halo-width": 1 },
      });
      // Reference point: main gate
      m.addLayer({
        id: "gate-dot",
        type: "circle",
        source: ROAD_LINES_SOURCE_ID,
        filter: ["==", ["get", "gate"], true],
        paint: { "circle-radius": 6, "circle-color": "#facc15", "circle-stroke-color": "#111", "circle-stroke-width": 2 },
      });
      m.addLayer({
        id: "gate-label",
        type: "symbol",
        source: ROAD_LINES_SOURCE_ID,
        filter: ["==", ["get", "gate"], true],
        layout: {
          "text-field": ["get", "label"],
          "text-font": FONT,
          "text-size": 12,
          "text-offset": [0, 1.4],
          "text-allow-overlap": true,
        },
        paint: { "text-color": "#fde68a", "text-halo-color": "rgba(0,0,0,0.8)", "text-halo-width": 1.5 },
      });

      // ---- routing graph, shown by the Nodes button ----
      m.addLayer({
        id: "node-lines",
        type: "line",
        source: ROAD_LINES_SOURCE_ID,
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { visibility: "none" },
        paint: { "line-color": "#0284c7", "line-width": 2 },
      });
      m.addSource(NODES_SOURCE_ID, { type: "geojson", data: EMPTY_FC });
      m.addLayer({
        id: "node-dots",
        type: "circle",
        source: NODES_SOURCE_ID,
        layout: { visibility: "none" },
        paint: {
          "circle-radius": ["case", ["==", ["get", "kind"], "junction"], 6, 3],
          "circle-color": "#38bdf8",
          "circle-stroke-color": "#0c4a6e",
          "circle-stroke-width": 1,
        },
      });

      // ---- selected plot: blue fill, dashed outline, edge dimensions, info block ----
      m.addSource(SELECTION_SOURCE_ID, { type: "geojson", data: EMPTY_FC });
      m.addLayer({
        id: "sel-fill",
        type: "fill",
        source: SELECTION_SOURCE_ID,
        filter: ["==", ["get", "kind"], "area"],
        paint: { "fill-color": "#2b83e0", "fill-opacity": 0.92 },
      });
      m.addLayer({
        id: "sel-outline",
        type: "line",
        source: SELECTION_SOURCE_ID,
        filter: ["==", ["get", "kind"], "outline"],
        paint: { "line-color": "#ffffff", "line-width": 2, "line-dasharray": [1.5, 1.5] },
      });
      m.addLayer({
        id: "sel-dims",
        type: "symbol",
        source: SELECTION_SOURCE_ID,
        minzoom: 19.2, // edge sizes need the plot to be large on screen
        filter: ["==", ["get", "kind"], "dim"],
        layout: {
          "text-field": ["get", "text"],
          "text-font": FONT,
          "text-size": ["interpolate", ["linear"], ["zoom"], 17, 7, 19, 11, 21, 18],
          "text-rotate": ["get", "angle"],
          "text-rotation-alignment": "map",
          "text-pitch-alignment": "map",
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        },
        paint: { "text-color": "#e8f1ff", "text-halo-color": "rgba(10,40,90,0.9)", "text-halo-width": 1.4 },
      });
      m.addLayer({
        id: "sel-info",
        type: "symbol",
        source: SELECTION_SOURCE_ID,
        minzoom: 19.2, // below this the block is bigger than the plot, so sel-number shows instead
        filter: ["==", ["get", "kind"], "info"],
        layout: {
          "text-field": [
            "format",
            ["get", "num"], { "font-scale": 1.6 },
            "\n", {},
            ["get", "yd"], { "font-scale": 0.7 },
            "\n", {},
            ["get", "ft"], { "font-scale": 0.8 },
            "\n", {},
            ["get", "ba"], { "font-scale": 0.55 },
          ] as unknown as maplibregl.ExpressionSpecification,
          "text-font": FONT,
          "text-size": ["interpolate", ["linear"], ["zoom"], 17, 7, 19, 12, 21, 20],
          "text-rotate": ["get", "angle"],
          "text-rotation-alignment": "map",
          "text-pitch-alignment": "map",
          "text-allow-overlap": true,
          "text-ignore-placement": true,
          "text-max-width": 20,
        },
        paint: { "text-color": "#ffffff" },
      });

      m.addLayer({
        id: "sel-number",
        type: "symbol",
        source: SELECTION_SOURCE_ID,
        minzoom: 17,
        maxzoom: 19.2,
        filter: ["==", ["get", "kind"], "info"],
        layout: {
          "text-field": ["get", "num"],
          "text-font": FONT,
          "text-size": ["interpolate", ["linear"], ["zoom"], 17, 9, 19.2, 15],
          "text-rotate": -90,
          "text-rotation-alignment": "map",
          "text-pitch-alignment": "map",
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        },
        paint: { "text-color": "#ffffff", "text-halo-color": "rgba(10,40,90,0.9)", "text-halo-width": 1.2 },
      });

      // ---- walking route (filled by RoutePanel) ----
      m.addSource(ROUTE_SOURCE_ID, { type: "geojson", data: EMPTY_FC });
      m.addLayer({
        id: "route-glow",
        type: "line",
        source: ROUTE_SOURCE_ID,
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#10b981", "line-width": 16, "line-blur": 7, "line-opacity": 0.6 },
      });
      m.addLayer({
        id: "route-line",
        type: "line",
        source: ROUTE_SOURCE_ID,
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#34d399", "line-width": 5 },
      });
      // The glow pulses, but only repaints while a route is on the m.
      const pulse = (now: number) => {
        pulseFrame = requestAnimationFrame(pulse);
        if (useAppStore.getState().activeRoute && m.getLayer("route-glow")) {
          m.setPaintProperty("route-glow", "line-opacity", 0.5 + Math.sin(now / 350) * 0.3);
        }
      };
      pulseFrame = requestAnimationFrame(pulse);
      m.addLayer({
        id: "route-ends",
        type: "circle",
        source: ROUTE_SOURCE_ID,
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 8,
          "circle-color": ["case", ["==", ["get", "end"], "start"], "#38bdf8", "#10b981"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });

      // ---- 3D: trees and landmarks (always on) and buildings (the Villa toggle) ----
      sceneryCache ??= buildSceneryFeatures();
      m.addSource(TREE_SOURCE_ID, { type: "geojson", data: sceneryCache });
      m.addSource(VILLA_SOURCE_ID, { type: "geojson", data: EMPTY_FC });
      for (const [id, source, visibility] of [
        [TREE_LAYER_ID, TREE_SOURCE_ID, "visible"],
        [VILLA_LAYER_ID, VILLA_SOURCE_ID, "none"],
      ] as const) {
        m.addLayer({
          id,
          type: "fill-extrusion",
          source,
          layout: { visibility },
          paint: {
            "fill-extrusion-color": ["get", "c"],
            "fill-extrusion-base": ["get", "b"],
            "fill-extrusion-height": ["get", "h"],
            "fill-extrusion-opacity": 1,
          },
        });
      }
      applyVillas(m, d.plots, d.matchIds, d.showVillas);
      applyOverlays(m, d.plots, d.showLabels, d.showNodes);
      applySelection(m, d.selectedPlot);
      // Google's tiles carry their own place names.
      if (basemap.kind !== "google") addNearbyPlaces(m);
      applySiteDimming(m);

      for (const layer of [FILL_LAYER_ID, SLAB_LAYER_ID]) {
        m.on("click", layer, (e) => {
          const id = e.features?.[0]?.properties?.id as string | undefined;
          if (id) onSelectPlotRef.current(id);
        });
        m.on("mouseenter", layer, () => {
          m.getCanvas().style.cursor = "pointer";
        });
        m.on("mouseleave", layer, () => {
          m.getCanvas().style.cursor = "";
        });
      }

      setMapState("ready");
      onMapReady(m);
    });

    });

    return () => {
      cancelled = true;
      window.clearTimeout(creditTimer);
      cancelAnimationFrame(pulseFrame);
      map?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" role="application" aria-label="Kutumb City township map" />
      {mapState === "loading" && (
        <p role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-300">
          Loading map...
        </p>
      )}
      {mapState === "failed" && (
        <p role="alert" className="absolute inset-0 z-40 flex items-center justify-center bg-[#0f1419] p-8 text-center text-sm text-slate-200">
          This map needs WebGL, which isn&apos;t available in this browser. Please try an up-to-date browser or another device.
        </p>
      )}
      {googleCredit !== null && (
        <div className="pointer-events-none absolute bottom-0.5 left-2 z-30 flex items-center gap-2 whitespace-nowrap text-[9px] text-white [text-shadow:0_1px_2px_rgb(0_0_0)] sm:bottom-1 sm:z-10 sm:gap-3 sm:text-[11px]">
          <span aria-label="Google Maps" className="text-[11px] font-semibold sm:text-sm">
            Google Maps
          </span>
          <span>{googleCredit}</span>
          <span className="hidden opacity-80 min-[420px]:inline">Plots and site layout: Kutumb City</span>
        </div>
      )}
    </div>
  );
}
