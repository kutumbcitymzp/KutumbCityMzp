import { create } from "zustand";
import { EMPTY_FILTERS, type ColorMode, type Filters } from "@/lib/plotFilters";
import { GATE_ID } from "@/lib/routing";
import type { PlotStatus, ZoneType } from "@/types/plot";

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export type SidePanel = "search" | "legend" | "gallery" | null;

interface AppState {
  filters: Filters;
  toggleStatus: (status: PlotStatus) => void;
  toggleZone: (zone: ZoneType) => void;
  toggleType: (key: string) => void;
  setArea: (area: [number, number] | null) => void;
  resetFilters: () => void;

  showVillas: boolean;
  setShowVillas: (show: boolean) => void;
  showLabels: boolean;
  setShowLabels: (show: boolean) => void;
  showNodes: boolean;
  setShowNodes: (show: boolean) => void;

  colorMode: ColorMode;
  setColorMode: (mode: ColorMode) => void;

  filtersOpen: boolean;
  setFiltersOpen: (open: boolean) => void;
  panel: SidePanel;
  setPanel: (panel: SidePanel) => void;

  /** Route form values: a plot number, or GATE_ID for the main gate. */
  routeStart: string;
  setRouteStart: (id: string) => void;
  routeEnd: string;
  setRouteEnd: (id: string) => void;
  /** The route currently drawn on the map. */
  activeRoute: { from: string; to: string } | null;
  setActiveRoute: (route: { from: string; to: string } | null) => void;

  selectedPlotId: string | null;
  selectPlot: (id: string | null) => void;

  isAdmin: boolean;
  setIsAdmin: (isAdmin: boolean) => void;

  isLoginModalOpen: boolean;
  setLoginModalOpen: (open: boolean) => void;

  editingPlotId: string | null;
  setEditingPlotId: (id: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  filters: EMPTY_FILTERS,
  toggleStatus: (status) => set((s) => ({ filters: { ...s.filters, statuses: toggle(s.filters.statuses, status) } })),
  toggleZone: (zone) => set((s) => ({ filters: { ...s.filters, zones: toggle(s.filters.zones, zone) } })),
  toggleType: (key) => set((s) => ({ filters: { ...s.filters, types: toggle(s.filters.types, key) } })),
  setArea: (area) => set((s) => ({ filters: { ...s.filters, area } })),
  resetFilters: () => set({ filters: EMPTY_FILTERS }),

  showVillas: false,
  setShowVillas: (showVillas) => set({ showVillas }),
  showLabels: true,
  setShowLabels: (showLabels) => set({ showLabels }),
  showNodes: false,
  setShowNodes: (showNodes) => set({ showNodes }),

  colorMode: "none",
  setColorMode: (colorMode) => set({ colorMode }),

  filtersOpen: false,
  setFiltersOpen: (filtersOpen) => set({ filtersOpen }),
  panel: null,
  setPanel: (panel) => set({ panel }),

  routeStart: GATE_ID,
  setRouteStart: (routeStart) => set({ routeStart }),
  routeEnd: "D24",
  setRouteEnd: (routeEnd) => set({ routeEnd }),
  activeRoute: null,
  setActiveRoute: (activeRoute) => set({ activeRoute }),

  selectedPlotId: null,
  selectPlot: (id) => set({ selectedPlotId: id }),

  isAdmin: false,
  setIsAdmin: (isAdmin) => set({ isAdmin }),

  isLoginModalOpen: false,
  setLoginModalOpen: (isLoginModalOpen) => set({ isLoginModalOpen }),

  editingPlotId: null,
  setEditingPlotId: (editingPlotId) => set({ editingPlotId }),
}));
