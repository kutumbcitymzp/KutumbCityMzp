"use client";

import * as maplibregl from "maplibre-gl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminLoginModal } from "@/components/admin/AdminLoginModal";
import { SeedBanner } from "@/components/admin/SeedBanner";
import { EditPlotModal } from "@/components/admin/EditPlotModal";
import { PlotCard } from "@/components/drawer/PlotCard";
import { FilterPanel } from "@/components/filters/FilterPanel";
import { GalleryModal } from "@/components/gallery/GalleryModal";
import { MapControls } from "@/components/map/MapControls";
import { resolveRoute, RouteController } from "@/components/map/RouteController";
import { LiveDataNotice } from "@/components/map/LiveDataNotice";
import { SidePanels, StatusLegend } from "@/components/map/SidePanels";
import { TownshipMap } from "@/components/map/TownshipMap";
import { plotCenter } from "@/lib/geo";
import { watchAdmin } from "@/lib/auth";
import { dataProvider, hasLiveStatus, type PlotSource } from "@/lib/data";
import { ftToLngLat, SITE_LOCATION } from "@/lib/data/mockPlots";
import { getPlotTypes, matchesFilters } from "@/lib/plotFilters";
import { isPhone, plotPadding, routeFitPadding } from "@/lib/responsive";
import { GATE_FT } from "@/lib/routing";
import { useAppStore } from "@/store/useAppStore";
import type { Plot } from "@/types/plot";

const GATE_LNGLAT = ftToLngLat(GATE_FT[0], GATE_FT[1]);

export default function Home() {
  const [plots, setPlots] = useState<Plot[]>([]);
  const [source, setSource] = useState<PlotSource>("loading");
  const [mapReady, setMapReady] = useState(false);
  const setIsAdmin = useAppStore((s) => s.setIsAdmin);
  const mapInstanceRef = useRef<maplibregl.Map | null>(null);

  const filters = useAppStore((s) => s.filters);
  const colorMode = useAppStore((s) => s.colorMode);
  const showVillas = useAppStore((s) => s.showVillas);
  const showLabels = useAppStore((s) => s.showLabels);
  const showNodes = useAppStore((s) => s.showNodes);
  const selectedPlotId = useAppStore((s) => s.selectedPlotId);
  const selectPlot = useAppStore((s) => s.selectPlot);
  const setFiltersOpen = useAppStore((s) => s.setFiltersOpen);
  const setPanel = useAppStore((s) => s.setPanel);
  const editingPlotId = useAppStore((s) => s.editingPlotId);
  const setEditingPlotId = useAppStore((s) => s.setEditingPlotId);

  useEffect(() => {
    return dataProvider.subscribeToPlots((next, from) => {
      setPlots(next);
      setSource(from);
    });
  }, []);

  // Stays logged in across refreshes.
  useEffect(() => watchAdmin(setIsAdmin), [setIsAdmin]);

  // Never present the built-in layout's "Available" as real sales information.
  const liveStatus = hasLiveStatus(source);
  const types = useMemo(() => getPlotTypes(plots), [plots]);
  const matchIds = useMemo(
    () => new Set(plots.filter((p) => matchesFilters(p, filters)).map((p) => p.id)),
    [plots, filters],
  );
  const selectedPlot = useMemo(() => plots.find((p) => p.id === selectedPlotId) ?? null, [plots, selectedPlotId]);
  const editingPlot = useMemo(() => plots.find((p) => p.id === editingPlotId) ?? null, [plots, editingPlotId]);

  const flyToPlot = useCallback(
    (plot: Plot) => {
      selectPlot(plot.id);
      setFiltersOpen(false);
      if (isPhone()) setPanel(null); // sheets share the same space, so the plot card takes over
      const map = mapInstanceRef.current;
      if (!map) return;

      // With a route on the map, keep all of it in view along with the new plot.
      const route = resolveRoute(useAppStore.getState().activeRoute, plots);
      if (route) {
        const bounds = new maplibregl.LngLatBounds(plotCenter(plot), plotCenter(plot));
        route.coordinates.forEach((point) => bounds.extend(point as [number, number]));
        map.fitBounds(bounds, {
          padding: routeFitPadding(),
          maxZoom: 19,
          duration: 1000,
          bearing: map.getBearing(),
          pitch: map.getPitch(),
        });
        return;
      }

      map.flyTo({
        center: plotCenter(plot),
        zoom: 20,
        padding: plotPadding(), // keeps the plot clear of the card
        duration: 1200,
        essential: true,
      });
    },
    [plots, selectPlot, setFiltersOpen, setPanel],
  );

  // Open a plot from a shared link, e.g. /?plot=B16
  const openedFromLink = useRef(false);
  useEffect(() => {
    if (openedFromLink.current || !mapReady || plots.length === 0) return;
    openedFromLink.current = true;
    const wanted = new URLSearchParams(window.location.search).get("plot")?.toUpperCase();
    const match = wanted ? plots.find((p) => p.plotNumber.toUpperCase() === wanted) : undefined;
    if (match) flyToPlot(match);
  }, [mapReady, plots, flyToPlot]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0f1419]">
      <TownshipMap
        plots={plots}
        matchIds={matchIds}
        colorMode={colorMode === "status" && !liveStatus ? "none" : colorMode}
        showVillas={showVillas}
        showLabels={showLabels}
        showNodes={showNodes}
        selectedPlot={selectedPlot}
        center={SITE_LOCATION}
        onSelectPlot={(id) => {
          const plot = plots.find((p) => p.id === id);
          if (plot) flyToPlot(plot);
        }}
        onMapReady={(map) => {
          mapInstanceRef.current = map;
          setMapReady(true);
        }}
      />

      <MapControls
        mapRef={mapInstanceRef}
        ready={mapReady}
        plots={plots}
        home={SITE_LOCATION}
        gate={GATE_LNGLAT}
        onJumpToPlot={flyToPlot}
      />
      <RouteController mapRef={mapInstanceRef} ready={mapReady} plots={plots} />
      <SidePanels plots={plots} types={types} onJumpToPlot={flyToPlot} />
      {liveStatus && <StatusLegend />}
      <FilterPanel plots={plots} types={types} />
      <PlotCard plot={selectedPlot} showStatus={liveStatus} />
      <LiveDataNotice source={source} />
      <SeedBanner source={source} plotCount={plots.length} />
      <GalleryModal />
      <AdminLoginModal />
      <EditPlotModal key={editingPlot?.id ?? "none"} plot={editingPlot} onClose={() => setEditingPlotId(null)} />
    </div>
  );
}
