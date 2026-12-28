import type { Plot, PlotPatch } from "@/types/plot";
import type { DataProvider, PlotSource } from "./types";
import { buildMockPlots } from "./mockPlots";

class MockDataProvider implements DataProvider {
  private plots: Plot[] = buildMockPlots();
  private listeners = new Set<(plots: Plot[], source: PlotSource) => void>();

  async getPlots(): Promise<Plot[]> {
    return this.plots;
  }

  subscribeToPlots(callback: (plots: Plot[], source: PlotSource) => void): () => void {
    this.listeners.add(callback);
    callback(this.plots, "mock");
    return () => this.listeners.delete(callback);
  }

  async updatePlot(id: string, patch: PlotPatch): Promise<void> {
    const index = this.plots.findIndex((p) => p.id === id);
    if (index === -1) throw new Error(`Plot ${id} not found`);

    const updated: Plot = { ...this.plots[index], ...patch, updatedAt: new Date().toISOString() };
    this.plots = [...this.plots.slice(0, index), updated, ...this.plots.slice(index + 1)];

    await new Promise((resolve) => setTimeout(resolve, 150));
    for (const listener of this.listeners) listener(this.plots, "mock");
  }
}

export const mockDataProvider = new MockDataProvider();
