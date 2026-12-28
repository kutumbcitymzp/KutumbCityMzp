import type { Plot, PlotStatus, ZoneType } from "@/types/plot";
import { STATUS_COLORS } from "@/types/plot";

export type ColorMode = "none" | "status" | "commercial";

export interface Filters {
  statuses: PlotStatus[]; // empty = all
  zones: ZoneType[]; // empty = all
  types: string[]; // plot-type keys, empty = all
  area: [number, number] | null; // null = full range
}

export const EMPTY_FILTERS: Filters = { statuses: [], zones: [], types: [], area: null };

export const ALL_STATUSES: PlotStatus[] = ["Available", "Registry Done", "Sample", "Sold"];
export const ALL_ZONES: ZoneType[] = ["Residential", "Commercial", "Amenities/Parks"];

/** Master-plan colours, by frontage x depth in ft. */
export const PLAN_COLORS: Record<string, string> = {
  "30x60": "#d9d566",
  "30x50": "#d5936f",
  "30x45": "#dfb9c0",
  "25x45": "#d7c7b2",
  "25x40": "#99a8b4",
};
export const COMMERCIAL_COLOR = "#c8b08a";
export const PARK_COLOR = "#4b772d";
/** Commercial toggle: the commercial blocks stand out against everything else dimmed. */
export const COMMERCIAL_HIGHLIGHT = "#f59e0b";
const DIMMED_COLOR = "#3f444c";

/** Residential plots are grouped by frontage x depth, e.g. "30x60". */
export function plotTypeKey(plot: Plot): string | null {
  if (plot.zoneType !== "Residential") return null;
  return `${parseFloat(plot.dimensions.width)}x${parseFloat(plot.dimensions.length)}`;
}

export interface PlotTypeInfo {
  key: string;
  label: string;
  color: string;
  count: number;
}

export function getPlotTypes(plots: Plot[]): PlotTypeInfo[] {
  const map = new Map<string, { sqft: number; count: number }>();
  for (const p of plots) {
    const key = plotTypeKey(p);
    if (!key) continue;
    const entry = map.get(key) ?? { sqft: p.dimensions.sqft, count: 0 };
    entry.count++;
    map.set(key, entry);
  }
  return [...map.entries()]
    .sort((a, b) => b[1].sqft - a[1].sqft)
    .map(([key, v]) => ({
      key,
      label: `${key.replace("x", "×")} ft · ${v.sqft} sq.ft`,
      color: PLAN_COLORS[key] ?? "#d7c7b2",
      count: v.count,
    }));
}

/** The plot's master-plan colour, ignoring status. */
export function getPlanColor(plot: Plot): string {
  if (plot.zoneType === "Commercial" || plot.plotNumber === "TEMPLE") return COMMERCIAL_COLOR;
  if (plot.zoneType === "Amenities/Parks") return PARK_COLOR;
  return PLAN_COLORS[plotTypeKey(plot) ?? ""] ?? "#d7c7b2";
}

export function getPlotColor(plot: Plot, mode: ColorMode): string {
  if (mode === "commercial") return plot.zoneType === "Commercial" ? COMMERCIAL_HIGHLIGHT : DIMMED_COLOR;
  if (mode === "status" && plot.zoneType === "Residential") return STATUS_COLORS[plot.status];
  return getPlanColor(plot);
}

export function matchesFilters(plot: Plot, f: Filters): boolean {
  if (f.statuses.length && !f.statuses.includes(plot.status)) return false;
  if (f.zones.length && !f.zones.includes(plot.zoneType)) return false;
  if (f.types.length) {
    const key = plotTypeKey(plot);
    if (!key || !f.types.includes(key)) return false;
  }
  if (f.area && (plot.dimensions.sqft < f.area[0] || plot.dimensions.sqft > f.area[1])) return false;
  return true;
}

export function activeFilterCount(f: Filters): number {
  return f.statuses.length + f.zones.length + f.types.length + (f.area ? 1 : 0);
}
