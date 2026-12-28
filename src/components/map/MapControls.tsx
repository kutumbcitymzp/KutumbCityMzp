"use client";

import type * as maplibregl from "maplibre-gl";
import {
  BookOpen,
  Compass,
  Crosshair,
  Home,
  Images,
  Info,
  LocateFixed,
  LogOut,
  Minus,
  Navigation,
  Plus,
  RotateCw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Trees,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { HOME_VIEW } from "@/components/map/TownshipMap";
import { useToast } from "@/components/ui/ToastProvider";
import { logout } from "@/lib/auth";
import { commercialZoom, homePadding, homeZoom, isPhone } from "@/lib/responsive";
import { activeFilterCount } from "@/lib/plotFilters";
import { useAppStore } from "@/store/useAppStore";
import type { Plot } from "@/types/plot";

interface Props {
  mapRef: React.RefObject<maplibregl.Map | null>;
  ready: boolean;
  plots: Plot[];
  home: [number, number];
  gate: [number, number];
  onJumpToPlot: (plot: Plot) => void;
}

const TOUR = ["A5", "B19", "C12", "D24", "OFFICE", "E20", "PARK2"];

const circle =
  "glass-pill relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white hover:text-amber-300";
const pill =
  "glass-pill flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-xs font-medium text-slate-200 hover:text-white";
/** Stacked icon and label on phones so all the actions fit; a pill on larger screens. */
const action =
  "glass-pill flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[10px] font-medium text-slate-200 hover:text-white sm:min-h-0 sm:flex-row sm:gap-2 sm:rounded-full sm:px-3 sm:py-2.5 sm:text-xs";

export function MapControls({ mapRef, ready, plots, home, gate, onJumpToPlot }: Props) {
  const colorMode = useAppStore((s) => s.colorMode);
  const setColorMode = useAppStore((s) => s.setColorMode);
  const showLabels = useAppStore((s) => s.showLabels);
  const setShowLabels = useAppStore((s) => s.setShowLabels);
  const filtersOpen = useAppStore((s) => s.filtersOpen);
  const setFiltersOpen = useAppStore((s) => s.setFiltersOpen);
  const filters = useAppStore((s) => s.filters);
  const panel = useAppStore((s) => s.panel);
  const setPanel = useAppStore((s) => s.setPanel);
  const selectedPlotId = useAppStore((s) => s.selectedPlotId);
  const selectPlot = useAppStore((s) => s.selectPlot);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const setIsAdmin = useAppStore((s) => s.setIsAdmin);
  const setLoginModalOpen = useAppStore((s) => s.setLoginModalOpen);
  const setEditingPlotId = useAppStore((s) => s.setEditingPlotId);
  const { showToast } = useToast();
  const gpsMarker = useRef<maplibregl.Marker | null>(null);
  const tourIndex = useRef(0);
  const [view, setView] = useState({ pitch: HOME_VIEW.pitch, bearing: HOME_VIEW.bearing });

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const sync = () => setView({ pitch: map.getPitch(), bearing: map.getBearing() });
    map.on("move", sync);
    return () => {
      map.off("move", sync);
    };
  }, [ready, mapRef]);

  const is3D = view.pitch > 10;
  const filterCount = activeFilterCount(filters);

  /**
   * On: lights up the commercial blocks and flies to a close, tilted view that fills the screen with them.
   * Off: returns to the home view.
   */
  function toggleCommercial(on: boolean) {
    setColorMode(on ? "commercial" : "none");
    if (!on) {
      goHome();
      return;
    }
    const map = mapRef.current;
    const points = plots.filter((p) => p.zoneType === "Commercial").flatMap((p) => p.coordinates);
    if (!map || points.length === 0) return;
    selectPlot(null);
    const lngs = points.map((c) => c[0]);
    const lats = points.map((c) => c[1]);
    map.flyTo({
      center: [(Math.min(...lngs) + Math.max(...lngs)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2],
      zoom: commercialZoom(),
      pitch: HOME_VIEW.pitch,
      bearing: HOME_VIEW.bearing,
      padding: homePadding(),
      duration: 1000,
    });
  }

  function goHome() {
    selectPlot(null);
    mapRef.current?.flyTo({ center: home, ...HOME_VIEW, zoom: homeZoom(HOME_VIEW.zoom), padding: homePadding(), duration: 1000 });
  }

  function nextTourStop() {
    const id = TOUR[tourIndex.current++ % TOUR.length];
    const plot = plots.find((p) => p.plotNumber === id);
    if (plot) onJumpToPlot(plot);
  }

  function showInfo() {
    const office = plots.find((p) => p.plotNumber === "OFFICE");
    if (office) onJumpToPlot(office);
  }

  function locateGate() {
    selectPlot(null);
    mapRef.current?.flyTo({
      center: gate,
      zoom: 18.5,
      pitch: HOME_VIEW.pitch,
      bearing: HOME_VIEW.bearing,
      padding: homePadding(),
      duration: 1200,
    });
  }

  async function share() {
    const url = new URL(window.location.href);
    url.search = "";
    if (selectedPlotId) url.searchParams.set("plot", selectedPlotId.replace(/^plot-/, ""));
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast("Link copied", "success");
    } catch {
      showToast(url.toString(), "info");
    }
  }

  function gps() {
    if (!navigator.geolocation) {
      showToast("Geolocation is not supported on this device", "info");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const map = mapRef.current;
        if (!map) return;
        const maplibre = await import("maplibre-gl");
        gpsMarker.current?.remove();
        gpsMarker.current = new maplibre.Marker({ color: "#3b82f6" })
          .setLngLat([coords.longitude, coords.latitude])
          .addTo(map);
        map.flyTo({ center: [coords.longitude, coords.latitude], zoom: 17 });
      },
      () => showToast("Could not get your location", "info"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function directions() {
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${home[1]},${home[0]}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  function handleLogout() {
    void logout();
    setIsAdmin(false);
    setEditingPlotId(null);
    showToast("Logged out", "info");
  }

  return (
    <>
      {/* Top-left: brand and compass */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-col gap-2 sm:left-4 sm:top-4 sm:gap-3">
        <div className="glass-pill flex items-center gap-2 rounded-2xl px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-200/40 bg-linear-to-br from-amber-400 to-amber-700 text-slate-950 shadow-lg">
            <Trees size={20} />
          </div>
          <div>
            <h1 className="font-serif text-sm font-bold leading-none tracking-widest text-amber-300 md:text-lg">
              KUTUMB CITY
            </h1>
            <p className="mt-0.5 text-[8px] uppercase tracking-[0.18em] text-slate-300 sm:text-[10px] sm:tracking-[0.22em]">Mirzapur</p>
          </div>
        </div>

        <button
          onClick={() => mapRef.current?.easeTo({ bearing: 0, duration: 600 })}
          title="Click to align north"
          aria-label="Align north"
          className="glass-pill pointer-events-auto relative h-12 w-12 rounded-full sm:h-14 sm:w-14"
        >
          <span className="absolute inset-0" style={{ transform: `rotate(${-view.bearing}deg)` }}>
            <span className="absolute left-1/2 top-1 -translate-x-1/2 text-[9px] font-extrabold text-red-400">N</span>
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] font-bold text-slate-400">S</span>
            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] font-bold text-slate-400">E</span>
            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[8px] font-bold text-slate-400">W</span>
            <span className="absolute left-1/2 top-1/2 flex h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 flex-col">
              <span className="h-1/2 w-full rounded-t-full bg-red-500" />
              <span className="h-1/2 w-full rounded-b-full bg-slate-300" />
            </span>
          </span>
        </button>
      </div>

      {/* Top-right: refresh and admin */}
      <div className="absolute right-3 top-3 z-30 flex items-center gap-2 sm:right-4 sm:top-4">
        <button onClick={() => window.location.reload()} className={circle} aria-label="Refresh page" title="Refresh page">
          <RotateCw size={17} />
        </button>
        {isAdmin ? (
          <button onClick={handleLogout} aria-label="Logout" className={`${pill} h-11 w-11 sm:h-auto sm:w-auto`}>
            <LogOut size={15} /> <span className="hidden sm:inline">Logout</span>
          </button>
        ) : (
          <button onClick={() => setLoginModalOpen(true)} aria-label="Admin login" className={`${pill} h-11 w-11 sm:h-auto sm:w-auto`}>
            <ShieldCheck size={15} /> <span className="hidden sm:inline">Admin</span>
          </button>
        )}
      </div>

      {/* Right edge */}
      <div className="no-scrollbar absolute right-3 top-16 z-20 flex max-h-[calc(100dvh-15.5rem)] flex-col gap-2 overflow-y-auto sm:right-4 sm:top-18 sm:max-h-[calc(100dvh-5.5rem)] sm:gap-2.5">
        <button
          onClick={() => mapRef.current?.easeTo({ pitch: is3D ? 0 : HOME_VIEW.pitch, duration: 600 })}
          title={is3D ? "Switch to 2D" : "Switch to 3D"}
          className={`${circle} text-xs font-extrabold tracking-wider`}
        >
          {is3D ? "2D" : "3D"}
        </button>
        <button onClick={() => mapRef.current?.zoomIn({ duration: 300 })} className={circle} aria-label="Zoom in" title="Zoom in">
          <Plus size={18} />
        </button>
        <button onClick={() => mapRef.current?.zoomOut({ duration: 300 })} className={circle} aria-label="Zoom out" title="Zoom out">
          <Minus size={18} />
        </button>
        <button onClick={goHome} className={circle} aria-label="Reset home view" title="Reset home view">
          <Home size={17} />
        </button>
        <button
          onClick={() => {
            selectPlot(null);
            if (isPhone()) setPanel(null);
            setFiltersOpen(!filtersOpen);
          }}
          className={circle}
          aria-label="Filters"
          title="Filters"
        >
          <SlidersHorizontal size={17} />
          {filterCount > 0 && (
            <span className="absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-bold text-slate-900">
              {filterCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setShowLabels(!showLabels)}
          className={`${circle} ${showLabels ? "" : "text-slate-500"}`}
          aria-label="Toggle plot labels"
          title="Toggle plot labels"
        >
          <Tag size={17} />
        </button>
        <button onClick={share} className={circle} aria-label="Copy share link" title="Copy share link">
          <Share2 size={17} />
        </button>
      </div>

      {/* Bottom-right: toggles and actions */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 px-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] *:pointer-events-auto sm:inset-x-auto sm:bottom-4 sm:right-4 sm:items-end sm:gap-2.5 sm:px-0 sm:pb-0 [@media(min-width:640px)_and_(max-height:560px)]:right-20">
        <div className="flex gap-2 sm:flex-col">
          <Toggle label="Commercial" on={colorMode === "commercial"} onChange={toggleCommercial} />
          <Toggle
            label="Status"
            on={colorMode === "status"}
            onChange={(on) => {
              // Status replaces Commercial, so its close-up view ends as well.
              if (colorMode === "commercial") goHome();
              setColorMode(on ? "status" : "none");
            }}
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          <button
            onClick={() => {
              if (isPhone()) setFiltersOpen(false);
              setPanel(panel === "gallery" ? null : "gallery");
            }}
            className={action}
          >
            <Images size={15} className="text-amber-400" /> Gallery
          </button>
          <button onClick={nextTourStop} className={action}>
            <Compass size={15} className="text-amber-400" /> Tour
          </button>
          <button
            onClick={() => {
              if (isPhone()) setFiltersOpen(false);
              setPanel(panel === "search" ? null : "search");
            }}
            className={action}
          >
            <Search size={15} className="text-emerald-400" /> Search
          </button>
          <button onClick={gps} className={action}>
            <LocateFixed size={15} className="text-sky-400" /> GPS
          </button>
          <button
            onClick={() => {
              if (isPhone()) setFiltersOpen(false);
              setPanel(panel === "legend" ? null : "legend");
            }}
            className={action}
          >
            <BookOpen size={15} className="text-amber-400" /> Brochure
          </button>
          <button onClick={showInfo} className={action}>
            <Info size={15} className="text-purple-400" /> Info
          </button>
          <button onClick={locateGate} className={action}>
            <Crosshair size={15} className="text-rose-400" /> Locate
          </button>
          <button onClick={directions} className={action}>
            <Navigation size={15} className="text-emerald-400" /> Directions
          </button>
        </div>
      </div>

      {/* Bottom-left: helper */}
      <div className="glass-pill pointer-events-none absolute bottom-10 left-4 z-10 hidden items-center gap-3 rounded-full px-3.5 py-2 text-[11px] text-slate-300 lg:flex">
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
        <span>
          <Send size={11} className="mr-1 inline" />
          Click any plot to inspect · Use <strong>Search</strong> to route · Toggle <strong>Commercial</strong> to see the commercial blocks
        </span>
      </div>
    </>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="glass-pill flex min-h-11 flex-1 items-center justify-between gap-2 rounded-full px-4 py-2 text-xs font-semibold tracking-wider text-slate-200 sm:min-h-0 sm:min-w-35 sm:flex-none sm:gap-4"
    >
      {label}
      <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${on ? "bg-emerald-500" : "bg-slate-600/80"}`}>
        <span className={`h-5 w-5 rounded-full bg-white shadow-md transition-transform ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}
