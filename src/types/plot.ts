export type PlotStatus = "Available" | "Sold" | "Registry Done" | "Sample";

export type ZoneType = "Residential" | "Commercial" | "Amenities/Parks";

export interface PlotDimensions {
  width: string;
  length: string;
  sqft: number;
  sqyd: number;
}

export type Compass = "North" | "East" | "South" | "West";

/** Compass direction of each side, standing inside the plot looking out at the road. */
export interface PlotSides {
  front: Compass;
  back: Compass;
  left: Compass;
  right: Compass;
}

export interface Plot {
  sides?: PlotSides;
  id: string;
  plotNumber: string;
  block: string;
  zoneType: ZoneType;
  status: PlotStatus;
  dimensions: PlotDimensions;
  builtUpArea: string;
  recommendedConfig: string;
  facingRoadWidth: string;
  facingDirection: string;
  coordinates: [number, number][];
  buyerName?: string;
  bookingRef?: string;
  updatedAt: string;
}

export type PlotPatch = Partial<Omit<Plot, "id">>;

export const STATUS_COLORS: Record<PlotStatus, string> = {
  Available: "#10B981",
  Sold: "#EF4444",
  "Registry Done": "#F59E0B",
  Sample: "#06B6D4",
};

export const ZONE_OVERRIDE_COLOR = "#4F46E5";

export function getPlotColor(plot: Pick<Plot, "status" | "zoneType">): string {
  if (plot.zoneType === "Commercial" || plot.zoneType === "Amenities/Parks") {
    return ZONE_OVERRIDE_COLOR;
  }
  return STATUS_COLORS[plot.status];
}
