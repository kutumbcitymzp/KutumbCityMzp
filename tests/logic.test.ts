import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { attemptLogin, hasAdminSession } from "@/lib/auth/mockAuth";
import { buildMockPlots } from "@/lib/data/mockPlots";
import { hasLiveStatus } from "@/lib/data/types";
import { activeFilterCount, EMPTY_FILTERS, matchesFilters } from "@/lib/plotFilters";
import { resizedCoordinates } from "@/lib/resizePlot";

const plots = buildMockPlots();
const residential = plots.find((p) => p.zoneType === "Residential")!;
const commercial = plots.find((p) => p.zoneType === "Commercial")!;
const env = process.env as Record<string, string | undefined>;
const originalEnv = env.NODE_ENV;

afterEach(() => {
  env.NODE_ENV = originalEnv;
});

test("the demo login is refused in production", () => {
  env.NODE_ENV = "production";
  assert.equal(attemptLogin("admin@example.com", "admin123"), false);
  assert.equal(hasAdminSession(), false);
});

test("the built-in layout's statuses are never treated as live", () => {
  assert.equal(hasLiveStatus("firestore"), true);
  for (const source of ["loading", "empty", "blocked"] as const) assert.equal(hasLiveStatus(source), false);
});

test("filters: empty matches everything, each filter narrows", () => {
  assert.ok(plots.every((p) => matchesFilters(p, EMPTY_FILTERS)));
  assert.equal(activeFilterCount(EMPTY_FILTERS), 0);
  const zones = { ...EMPTY_FILTERS, zones: ["Commercial" as const] };
  assert.equal(matchesFilters(commercial, zones), true);
  assert.equal(matchesFilters(residential, zones), false);
  const area = { ...EMPTY_FILTERS, area: [1, 2] as [number, number] };
  assert.equal(matchesFilters(residential, area), false);
});

test("resizing scales the plot, and refuses bad sizes", () => {
  const span = (ring: [number, number][], axis: 0 | 1) => {
    const values = ring.map((c) => c[axis]);
    return Math.max(...values) - Math.min(...values);
  };
  const width = parseFloat(residential.dimensions.width);
  const length = parseFloat(residential.dimensions.length);
  const before = span(residential.coordinates, 0) * span(residential.coordinates, 1);
  const ring = resizedCoordinates(residential, width * 2, length);
  assert.ok(ring);
  const after = span(ring, 0) * span(ring, 1);
  assert.ok(Math.abs(after / before - 2) < 0.01, `area ratio ${after / before}`);
  assert.equal(resizedCoordinates(residential, 0, length), null);
  assert.equal(resizedCoordinates(commercial, 30, 60), null);
});
