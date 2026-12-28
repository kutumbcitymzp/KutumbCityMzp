import type { Compass, Plot, PlotPatch, PlotSides, PlotStatus, ZoneType } from "@/types/plot";

/**
 * Kutumb City (Mirzapur) master plan.
 *
 * Plot positions come from the master-plan image (900 x 1600 px); plot SIZES come from the
 * legend (frontage x depth in ft), so every plot polygon has its exact real-world dimensions.
 *
 * Orientation: the plan's compass shows NORTH pointing to the image's RIGHT and EAST pointing
 * DOWN. So in image space: right = North, down = East, left = South, up = West.
 */
export const SITE_ANCHOR: [number, number] = [82.68079970723743, 24.917869918144078]; // [lng, lat]
/**
 * The site's location on Google Maps [lng, lat], used to centre the map and for directions.
 * Plots and roads are positioned from SITE_ANCHOR; plots saved in Firestore keep their own positions.
 */
export const SITE_LOCATION: [number, number] = [82.68077419185643, 24.91783346558273];
const IMG_CENTER_PX: [number, number] = [450, 800];
/** Rough feet-per-pixel of the image, used only to position rows/blocks. */
const FT_PER_PX = 0.65;

const FT_PER_DEG_LAT = 364000;
const FT_PER_DEG_LON = 364000 * Math.cos((SITE_ANCHOR[1] * Math.PI) / 180);

/** north/east offsets in feet from the site anchor -> [lng, lat] */
function geo(northFt: number, eastFt: number): [number, number] {
  return [SITE_ANCHOR[0] + eastFt / FT_PER_DEG_LON, SITE_ANCHOR[1] + northFt / FT_PER_DEG_LAT];
}

const pxN = (x: number) => (x - IMG_CENTER_PX[0]) * FT_PER_PX; // image x -> north ft
const pxE = (y: number) => (y - IMG_CENTER_PX[1]) * FT_PER_PX; // image y -> east ft

/** Image pixel -> [north, east] feet from the site anchor. */
export function pxToFt(x: number, y: number): [number, number] {
  return [pxN(x), pxE(y)];
}

/** [north, east] feet from the site anchor -> [lng, lat]. */
export function ftToLngLat(n: number, e: number): [number, number] {
  return geo(n, e);
}

/** [lng, lat] -> [north, east] feet from the site anchor. */
export function lngLatToFt(lng: number, lat: number): [number, number] {
  return [(lat - SITE_ANCHOR[1]) * FT_PER_DEG_LAT, (lng - SITE_ANCHOR[0]) * FT_PER_DEG_LON];
}

/**
 * "image": plot polygons follow the master-plan picture exactly (so they line up with the overlay).
 * "legend": plot polygons use the exact legend dimensions (30x60 ft etc.); they will not line up
 *           perfectly with the picture because the picture is not drawn to scale.
 */
const GEOMETRY: "image" | "legend" = "image";

export const MASTERPLAN_IMAGE = { url: "/masterplan-cutout.png", width: 900, height: 1600 };

/** Ground corners [lng, lat] of the master-plan picture: top-left, top-right, bottom-right, bottom-left. */
export function masterPlanCorners(): [number, number][] {
  const { width: w, height: h } = MASTERPLAN_IMAGE;
  return [
    geo(pxN(0), pxE(0)),
    geo(pxN(w), pxE(0)),
    geo(pxN(w), pxE(h)),
    geo(pxN(0), pxE(h)),
  ];
}

/** Rectangle from north/east ranges in feet (clockwise ring). */
function boxFt(n0: number, n1: number, e0: number, e1: number): [number, number][] {
  return [geo(n0, e0), geo(n0, e1), geo(n1, e1), geo(n1, e0)];
}

/** Rectangle from image pixels (used for parks / commercial plots). */
function rectPx(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  return boxFt(pxN(x0), pxN(x1), pxE(y0), pxE(y1));
}

// ---- compass helpers --------------------------------------------------------------------------

type ImgDir = "up" | "down" | "left" | "right";
const IMG_TO_COMPASS: Record<ImgDir, Compass> = { up: "West", down: "East", left: "South", right: "North" };
const CLOCKWISE: Compass[] = ["North", "East", "South", "West"];

/**
 * Sides of a plot, seen standing INSIDE the plot looking out at the road (the front):
 * front = road side, back = opposite, right = clockwise of front, left = counter-clockwise.
 */
export function sidesFromFacing(front: Compass): PlotSides {
  const i = CLOCKWISE.indexOf(front);
  return {
    front,
    right: CLOCKWISE[(i + 1) % 4],
    back: CLOCKWISE[(i + 2) % 4],
    left: CLOCKWISE[(i + 3) % 4],
  };
}

// ---- plot categories (from the plan legend) ---------------------------------------------------

type Cat = "yellow" | "orange" | "pink" | "beige" | "blue";
const CATS: Record<Cat, { w: number; l: number }> = {
  yellow: { w: 30, l: 60 }, // 1800 sq ft
  orange: { w: 30, l: 50 }, // 1500 sq ft
  pink: { w: 30, l: 45 }, // 1350 sq ft
  beige: { w: 25, l: 45 }, // 1125 sq ft
  blue: { w: 25, l: 40 }, // 1000 sq ft
};

const ROAD_BY_BLOCK: Record<string, string> = { A: "35 ft", B: "30 ft", C: "25 ft", D: "25 ft", E: "25 ft" };
const STATUS_CYCLE: PlotStatus[] = ["Available", "Sold", "Available", "Registry Done", "Available", "Sample", "Available"];
const STAMP = "2026-11-03T00:00:00Z";

type Anchor = "center" | "start" | "end";

interface RowOpts {
  /** image-space direction the plot fronts onto (the road side) */
  facing: ImgDir;
  /** where to pin the plot depth inside its pixel band (back-to-back rows meet at the shared line) */
  anchor?: Anchor;
}

function placeInBand(startFt: number, endFt: number, sizeFt: number, anchor: Anchor): [number, number] {
  if (anchor === "start") return [startFt, startFt + sizeFt];
  if (anchor === "end") return [endFt - sizeFt, endFt];
  const mid = (startFt + endFt) / 2;
  return [mid - sizeFt / 2, mid + sizeFt / 2];
}

const plots: Plot[] = [];
let counter = 0;

function pushResidential(label: string, cat: Cat, coordinates: [number, number][], facing: ImgDir) {
  const block = label[0];
  const { w, l } = CATS[cat];
  const sqft = w * l;
  const sqyd = Math.round((sqft / 9) * 100) / 100;
  const status = STATUS_CYCLE[counter++ % STATUS_CYCLE.length];
  const front = IMG_TO_COMPASS[facing];
  plots.push({
    id: `plot-${label}`,
    plotNumber: label,
    block,
    zoneType: "Residential",
    status,
    dimensions: { width: `${w} ft`, length: `${l} ft`, sqft, sqyd },
    builtUpArea: `${Math.round(sqft * 1.6)} sqft`,
    recommendedConfig: sqft >= 1500 ? "3BHK / 2T" : "2BHK / 2T",
    facingRoadWidth: ROAD_BY_BLOCK[block] ?? "25 ft",
    facingDirection: front,
    sides: sidesFromFacing(front),
    coordinates,
    updatedAt: STAMP,
    ...(status === "Sold" ? { buyerName: `Buyer ${label}`, bookingRef: `BK-${label}-2026` } : {}),
  });
}

/**
 * Row of plots running along the image x-axis (= north-south), labels listed in image order
 * (left -> right = south -> north). Frontage runs along the row, depth across it.
 */
function rowAlongX(labels: string[], x0: number, x1: number, y0: number, y1: number, cat: Cat, o: RowOpts) {
  const { w, l } = CATS[cat];
  const exact = GEOMETRY === "legend";
  const [e0, e1] = exact ? placeInBand(pxE(y0), pxE(y1), l, o.anchor ?? "center") : [pxE(y0), pxE(y1)];
  const step = exact ? w : (pxN(x1) - pxN(x0)) / labels.length;
  const startN = exact ? (pxN(x0) + pxN(x1)) / 2 - (labels.length * step) / 2 : pxN(x0);
  labels.forEach((label, i) => {
    pushResidential(label, cat, boxFt(startN + i * step, startN + (i + 1) * step, e0, e1), o.facing);
  });
}

/**
 * Column of plots running along the image y-axis (= east-west), labels listed top -> bottom.
 * Frontage runs along the column (east-west), depth across it (north-south).
 */
function colAlongY(labels: string[], x0: number, x1: number, y0: number, y1: number, cat: Cat, o: RowOpts) {
  const { w, l } = CATS[cat];
  const exact = GEOMETRY === "legend";
  const [n0, n1] = exact ? placeInBand(pxN(x0), pxN(x1), l, o.anchor ?? "center") : [pxN(x0), pxN(x1)];
  const step = exact ? w : (pxE(y1) - pxE(y0)) / labels.length;
  const startE = exact ? (pxE(y0) + pxE(y1)) / 2 - (labels.length * step) / 2 : pxE(y0);
  labels.forEach((label, i) => {
    pushResidential(label, cat, boxFt(n0, n1, startE + i * step, startE + (i + 1) * step), o.facing);
  });
}

function pushSpecial(
  id: string,
  name: string,
  zoneType: ZoneType,
  block: string,
  sqft: number,
  coordinates: [number, number][],
  facing: ImgDir,
  roadWidth: string,
) {
  const sqyd = Math.round((sqft / 9) * 100) / 100;
  const front = IMG_TO_COMPASS[facing];
  plots.push({
    id: `plot-${id}`,
    plotNumber: id,
    block,
    zoneType,
    status: "Available",
    dimensions: { width: "-", length: "-", sqft, sqyd },
    builtUpArea: zoneType === "Commercial" ? `${sqft} sqft` : "N/A",
    recommendedConfig: name,
    facingRoadWidth: roadWidth,
    facingDirection: front,
    sides: sidesFromFacing(front),
    coordinates,
    updatedAt: STAMP,
  });
}

const range = (from: number, to: number, prefix: string) => {
  const out: string[] = [];
  const step = from <= to ? 1 : -1;
  for (let n = from; n !== to + step; n += step) out.push(`${prefix}${n}`);
  return out;
};

export function buildMockPlots(): Plot[] {
  if (plots.length > 0) return plots.map((p) => ({ ...p }));

  // Rows facing "up" front the road above them (West); rows facing "down" front the road below (East).
  // Back-to-back pairs meet on the shared line: top row anchored "end", bottom row "start".

  // ---- Block E ----
  rowAlongX(range(31, 23, "E"), 475, 850, 98, 172, "blue", { facing: "down" });
  rowAlongX(range(12, 16, "E"), 58, 270, 235, 297, "blue", { facing: "up", anchor: "end" });
  rowAlongX(range(11, 7, "E"), 58, 270, 297, 357, "blue", { facing: "down", anchor: "start" });
  rowAlongX(["E17", "E18"], 472, 565, 203, 278, "pink", { facing: "up", anchor: "end" });
  rowAlongX(["E19", "E20"], 565, 659, 203, 278, "orange", { facing: "up", anchor: "end" });
  rowAlongX(["E21", "E22"], 659, 752, 203, 278, "yellow", { facing: "up", anchor: "end" });
  rowAlongX(["E6", "E5"], 472, 565, 280, 355, "pink", { facing: "down", anchor: "start" });
  rowAlongX(["E4", "E3"], 565, 659, 280, 355, "orange", { facing: "down", anchor: "start" });
  rowAlongX(["E2", "E1"], 659, 752, 280, 355, "yellow", { facing: "down", anchor: "start" });

  // ---- Block D ----
  rowAlongX(range(19, 28, "D"), 58, 435, 395, 455, "beige", { facing: "up", anchor: "end" });
  rowAlongX(range(18, 9, "D"), 58, 435, 455, 515, "beige", { facing: "down", anchor: "start" });
  rowAlongX(range(29, 36, "D"), 472, 850, 390, 450, "pink", { facing: "up", anchor: "end" });
  rowAlongX(range(8, 1, "D"), 472, 850, 450, 515, "pink", { facing: "down", anchor: "start" });

  // ---- Block C (single rows between two 25 ft roads) ----
  rowAlongX(range(16, 9, "C"), 58, 435, 550, 638, "yellow", { facing: "up" });
  rowAlongX(range(8, 1, "C"), 472, 850, 550, 638, "yellow", { facing: "up" });

  // ---- Block B ----
  rowAlongX(range(16, 22, "B"), 158, 437, 675, 750, "orange", { facing: "up", anchor: "end" });
  rowAlongX(range(15, 9, "B"), 158, 437, 750, 825, "orange", { facing: "down", anchor: "start" });
  rowAlongX(range(23, 30, "B"), 472, 850, 675, 750, "orange", { facing: "up", anchor: "end" });
  rowAlongX(range(8, 1, "B"), 472, 850, 750, 825, "orange", { facing: "down", anchor: "start" });

  // ---- Block A (35 ft spine road runs along the image y-axis at x ~ 680) ----
  // left column is on the spine's South... image-left = South side, fronts "right" (= North, towards spine)
  colAlongY(range(9, 1, "A"), 582, 655, 860, 1274, "orange", { facing: "right", anchor: "end" });
  colAlongY(range(18, 10, "A"), 710, 788, 860, 1274, "orange", { facing: "left", anchor: "start" });

  // ---- Parks & amenities ----
  pushSpecial("PARK1", "Park 1", "Amenities/Parks", "Amenities", 6500, rectPx(58, 675, 152, 825), "down", "30 ft");
  pushSpecial("PARK2", "Park 2", "Amenities/Parks", "Amenities", 7000, rectPx(755, 200, 850, 357), "up", "25 ft");
  pushSpecial("KIDS", "Kids Zone", "Amenities/Parks", "Amenities", 4500, rectPx(55, 145, 270, 205), "down", "25 ft");
  pushSpecial("OFFICE", "Kutumb City Office & Farmhouse", "Amenities/Parks", "Amenities", 9000, rectPx(308, 145, 432, 355), "right", "30 ft");

  // ---- Commercial plots (legend areas) ----
  pushSpecial("GYM", "Gym", "Commercial", "Commercial", 1500, rectPx(582, 1310, 655, 1360), "right", "35 ft");
  pushSpecial("SALOON", "Unisex Saloon", "Commercial", "Commercial", 1500, rectPx(582, 1360, 655, 1405), "right", "35 ft");
  pushSpecial("OFFICE-C", "Office", "Commercial", "Commercial", 1500, rectPx(582, 1405, 655, 1440), "right", "35 ft");
  pushSpecial("FOOD", "Food Court & Cafe", "Commercial", "Commercial", 3000, rectPx(582, 1440, 655, 1535), "right", "35 ft");
  pushSpecial("CLINIC", "Clinic & Pharmacy", "Commercial", "Commercial", 1500, rectPx(715, 1315, 788, 1360), "left", "35 ft");
  pushSpecial("DAIRY", "Dairy Shop", "Commercial", "Commercial", 1500, rectPx(715, 1360, 788, 1405), "left", "35 ft");
  pushSpecial("TEMPLE", "Temple", "Amenities/Parks", "Amenities", 1500, rectPx(715, 1405, 788, 1440), "left", "35 ft");
  pushSpecial("SHOP", "Shopping Complex", "Commercial", "Commercial", 3000, rectPx(715, 1440, 788, 1535), "left", "35 ft");

  return plots.map((p) => ({ ...p }));
}

export type { PlotPatch };
