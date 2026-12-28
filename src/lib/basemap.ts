import type * as maplibregl from "maplibre-gl";
import { SITE_ANCHOR } from "@/lib/data/mockPlots";

/**
 * Background imagery. With NEXT_PUBLIC_GOOGLE_MAPS_API_KEY set, uses Google's Map Tiles API
 * (satellite plus Google's roads and place labels). Without a key, or if Google refuses the
 * request, it falls back to Esri imagery, so the plots always have a map under them.
 */
export interface Basemap {
  kind: "google" | "esri";
  source: maplibregl.RasterSourceSpecification;
  session?: string;
}

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
const TILE_HOST = "https://tile.googleapis.com";
/** The map waits for the basemap, so a stalled Google request must not hold it back. */
const GOOGLE_TIMEOUT_MS = 8000;

const ESRI: Basemap = {
  kind: "esri",
  source: {
    type: "raster",
    tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
    tileSize: 256,
    // Esri has no imagery here beyond z18 (z19 returns "Map data not yet available").
    maxzoom: 18,
    attribution: "Esri, Maxar, Earthstar Geographics",
  },
};

interface ViewportInfo {
  copyright?: string;
  maxZoomRects?: { maxZoom: number; north: number; south: number; east: number; west: number }[];
}

async function viewportInfo(session: string, zoom: number, b: { n: number; s: number; e: number; w: number }) {
  const q = new URLSearchParams({
    session,
    key: KEY ?? "",
    zoom: String(zoom),
    north: String(b.n),
    south: String(b.s),
    east: String(b.e),
    west: String(b.w),
  });
  const res = await fetch(`${TILE_HOST}/tile/v1/viewport?${q}`, { signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`viewport ${res.status}`);
  return (await res.json()) as ViewportInfo;
}

/** The deepest zoom Google has imagery for at the site, so we never request empty tiles. */
async function siteMaxZoom(session: string): Promise<number> {
  const [lng, lat] = SITE_ANCHOR;
  const d = 0.002;
  const info = await viewportInfo(session, 21, { n: lat + d, s: lat - d, e: lng + d, w: lng - d });
  const here = (info.maxZoomRects ?? []).filter(
    (r) => lat <= r.north && lat >= r.south && lng <= r.east && lng >= r.west,
  );
  return here.length ? Math.max(...here.map((r) => r.maxZoom)) : 19;
}

async function createGoogleBasemap(key: string): Promise<Basemap> {
  const res = await fetch(`${TILE_HOST}/v1/createSession?key=${encodeURIComponent(key)}`, {
    method: "POST",
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mapType: "satellite",
      language: "en-IN",
      region: "IN",
      layerTypes: ["layerRoadmap"], // Google's roads and place names, drawn onto the satellite
      overlay: false,
    }),
  });
  if (!res.ok) throw new Error(`createSession ${res.status}`);
  const { session, tileWidth } = (await res.json()) as { session: string; tileWidth?: number };
  const maxzoom = await siteMaxZoom(session).catch(() => 19);
  return {
    kind: "google",
    session,
    source: {
      type: "raster",
      tiles: [`${TILE_HOST}/v1/2dtiles/{z}/{x}/{y}?session=${session}&key=${encodeURIComponent(key)}`],
      tileSize: tileWidth ?? 256,
      maxzoom,
    },
  };
}

let pending: Promise<Basemap> | null = null;

/** Resolves once per page load. Never rejects: any failure falls back to Esri. */
export function loadBasemap(): Promise<Basemap> {
  pending ??= KEY
    ? createGoogleBasemap(KEY).catch((err) => {
        console.warn("Google Map Tiles unavailable, using Esri imagery:", err);
        return ESRI;
      })
    : Promise.resolve(ESRI);
  return pending;
}

/** Google's required attribution text for what is on screen right now. */
export async function googleCopyright(basemap: Basemap, map: maplibregl.Map): Promise<string> {
  if (!basemap.session) return "";
  const b = map.getBounds();
  const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));
  const info = await viewportInfo(basemap.session, Math.round(map.getZoom()), {
    n: clamp(b.getNorth(), 89.9),
    s: clamp(b.getSouth(), 89.9),
    e: clamp(b.getEast(), 179.9),
    w: clamp(b.getWest(), 179.9),
  });
  return info.copyright ?? "";
}

const SATELLITE_LAYER = "satellite-layer";

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/**
 * How far the view has left the township: 0 = at the site (dark), 1 = away (normal map).
 * Dark while the view is within about 450 m of the site, fully normal beyond about 900 m or
 * when zoomed far out.
 */
export function awayFromSite(map: maplibregl.Map): number {
  const c = map.getCenter();
  const [lng, lat] = SITE_ANCHOR;
  const metres = Math.hypot((c.lat - lat) * 110800, (c.lng - lng) * 111320 * Math.cos((lat * Math.PI) / 180));
  return Math.max(smooth(450, 900, metres), 1 - smooth(13.5, 15, map.getZoom()));
}

/** Greyscale and dim near the township, fading to the normal map away from it. */
export function applySiteDimming(map: maplibregl.Map) {
  if (!map.getLayer(SATELLITE_LAYER)) return;
  const t = awayFromSite(map);
  map.setPaintProperty(SATELLITE_LAYER, "raster-saturation", -1 + t);
  map.setPaintProperty(SATELLITE_LAYER, "raster-brightness-max", 0.42 + 0.58 * t);
  map.setPaintProperty(SATELLITE_LAYER, "raster-contrast", 0.1 * (1 - t));
}

export function basemapStyle(basemap: Basemap): maplibregl.StyleSpecification {
  return {
    version: 8,
    // Served from public/fonts, so plot names never depend on an outside font server.
    glyphs: "/fonts/{fontstack}/{range}.pbf",
    sources: { satellite: basemap.source },
    layers: [
      {
        id: SATELLITE_LAYER,
        type: "raster",
        source: "satellite",
        paint: {
          "raster-saturation": -1,
          "raster-brightness-max": 0.42,
          "raster-contrast": 0.1,
          "raster-fade-duration": 0,
        },
      },
    ],
  };
}
