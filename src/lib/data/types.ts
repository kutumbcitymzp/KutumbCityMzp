import type { Plot, PlotPatch } from "@/types/plot";

/**
 * Where the plots on screen came from:
 * - "loading":   Firebase hasn't answered yet, so the built-in layout is shown
 * - "firestore": live data from Firebase
 * - "empty":     Firebase works but holds no plots yet, so the built-in layout is shown
 * - "blocked":   Firebase refused, failed or can't be reached, built-in layout shown
 * - "mock":      demo mode, no Firebase keys
 */
export type PlotSource = "loading" | "firestore" | "empty" | "blocked" | "mock";

/** Sales statuses are only real for these sources. The built-in layout shows every plot as Available. */
export function hasLiveStatus(source: PlotSource): boolean {
  return source === "firestore" || source === "mock";
}

export interface DataProvider {
  getPlots(): Promise<Plot[]>;
  subscribeToPlots(callback: (plots: Plot[], source: PlotSource) => void): () => void;
  updatePlot(id: string, patch: PlotPatch): Promise<void>;
}
