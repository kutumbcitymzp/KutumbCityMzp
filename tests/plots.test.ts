import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildMockPlots, SITE_ANCHOR } from "@/lib/data/mockPlots";
import { findRoute, GATE_ID } from "@/lib/routing";

const plots = buildMockPlots();

test("plot ids and numbers are unique", () => {
  assert.equal(new Set(plots.map((p) => p.id)).size, plots.length);
  assert.equal(new Set(plots.map((p) => p.plotNumber)).size, plots.length);
});

test("share links can find every plot: the id is plot-<number>", () => {
  for (const p of plots) assert.equal(p.id, `plot-${p.plotNumber}`);
});

test("every plot has a usable shape on the site", () => {
  for (const p of plots) {
    assert.ok(p.coordinates.length >= 3, p.plotNumber);
    for (const [lng, lat] of p.coordinates) {
      assert.ok(Math.abs(lng - SITE_ANCHOR[0]) < 0.02, `${p.plotNumber} lng`);
      assert.ok(Math.abs(lat - SITE_ANCHOR[1]) < 0.02, `${p.plotNumber} lat`);
    }
    assert.ok(p.dimensions.sqft > 0, p.plotNumber);
  }
});

test("every plot can be reached by road from the main gate", () => {
  for (const p of plots) {
    const route = findRoute(GATE_ID, p);
    assert.ok(route, `no route to ${p.plotNumber}`);
    assert.ok(route.distanceFt > 0, p.plotNumber);
  }
});

test("no plot data holds pricing", () => {
  const pricing = /price|rate|cost|amount|currency|rupee|inr/i;
  const walk = (value: unknown): void => {
    if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        assert.ok(!pricing.test(key), `pricing field: ${key}`);
        walk(child);
      }
    }
  };
  walk(plots);
});

test("firestore.rules accepts every public plot field, and refuses private ones", () => {
  const rules = readFileSync("firestore.rules", "utf8");
  const list = /function plotFields\(\) \{\s*return \[([^\]]+)\]/.exec(rules);
  assert.ok(list, "plotFields() not found in firestore.rules");
  const allowed = new Set([...list[1].matchAll(/'(\w+)'/g)].map((m) => m[1]));
  assert.ok(!allowed.has("buyerName") && !allowed.has("bookingRef"));
  for (const p of plots) {
    for (const key of Object.keys(p)) {
      if (key !== "buyerName" && key !== "bookingRef") assert.ok(allowed.has(key), `rules refuse field: ${key}`);
    }
  }
});
