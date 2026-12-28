import type { Plot } from "@/types/plot";
import { getPlotColor, type ColorMode } from "@/lib/plotFilters";

export function plotsToGeoJSON(plots: Plot[], mode: ColorMode, matchIds: Set<string>): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: plots.map((plot) => {
      const ring = [...plot.coordinates, plot.coordinates[0]];
      const lats = plot.coordinates.map((c) => c[1]);
      const lngs = plot.coordinates.map((c) => c[0]);
      const northSize = Math.max(...lats) - Math.min(...lats);
      const eastSize = (Math.max(...lngs) - Math.min(...lngs)) * Math.cos((lats[0] * Math.PI) / 180);
      const match = matchIds.has(plot.id);
      return {
        type: "Feature",
        id: plot.id,
        geometry: { type: "Polygon", coordinates: [ring] },
        properties: {
          id: plot.id,
          plotNumber: plot.plotNumber,
          name: plot.recommendedConfig,
          // Area names run along the plot's long side so they fit (0 = reads east, -90 = reads north).
          labelAngle: eastSize >= northSize ? 0 : -90,
          // Small named plots have long names; they only get a label once zoomed in.
          large: plot.dimensions.sqft >= 4000 || (mode === "commercial" && plot.zoneType === "Commercial"),
          // parks / amenities / commercial plots are labelled by name, houses by number
          named: plot.zoneType !== "Residential",
          match,
          // Matching plots stand as slim slabs; plots filtered out lie flat and dark.
          raised: match,
          color: match ? getPlotColor(plot, mode) : "#2a2a2a",
          fillOpacity: match ? 1 : 0.85,
          lineOpacity: match ? 0.9 : 0.3,
        },
      };
    }),
  };
}

export function plotCenter(plot: Plot): [number, number] {
  const lons = plot.coordinates.map((c) => c[0]);
  const lats = plot.coordinates.map((c) => c[1]);
  return [
    lons.reduce((a, b) => a + b, 0) / lons.length,
    lats.reduce((a, b) => a + b, 0) / lats.length,
  ];
}
