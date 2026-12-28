// Copies MapLibre's web worker into public/ so it is served at a stable URL.
// The bundler relocates MapLibre, which breaks its automatic worker lookup. Without the worker,
// no GeoJSON layer renders (plots, roads, routes, houses). See setWorkerUrl in TownshipMap.tsx.
// Runs before `dev` and `build`, so the copy always matches the installed MapLibre version.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre-gl-worker.mjs");
