"use client";

import { MapPin, Navigation, Pencil, Route, X } from "lucide-react";
import { useState } from "react";
import { PlotBlueprint } from "@/components/blueprint/PlotBlueprint";
import { getPlanColor } from "@/lib/plotFilters";
import { isPhone } from "@/lib/responsive";
import { GATE_ID } from "@/lib/routing";
import { useAppStore } from "@/store/useAppStore";
import { STATUS_COLORS, type Plot } from "@/types/plot";

/** Floating card for the clicked plot. */
export function PlotCard({ plot, showStatus }: { plot: Plot | null; showStatus: boolean }) {
  const selectPlot = useAppStore((s) => s.selectPlot);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const setEditingPlotId = useAppStore((s) => s.setEditingPlotId);
  const routeStart = useAppStore((s) => s.routeStart);
  const setRouteStart = useAppStore((s) => s.setRouteStart);
  const setRouteEnd = useAppStore((s) => s.setRouteEnd);
  const setActiveRoute = useAppStore((s) => s.setActiveRoute);
  const setPanel = useAppStore((s) => s.setPanel);
  const [collapsed, setCollapsed] = useState(false);

  if (!plot) return null;

  const residential = plot.zoneType === "Residential";
  const named = !residential;
  const dims = residential ? `${parseFloat(plot.dimensions.width)}' × ${parseFloat(plot.dimensions.length)}'` : "As per plan";

  function routeTo(from: string, to: string) {
    setRouteStart(from);
    setRouteEnd(to);
    setActiveRoute({ from, to });
    if (isPhone()) selectPlot(null); // the sheet would otherwise cover the route
  }

  return (
    <div className="glass-panel absolute inset-x-0 bottom-0 z-40 max-h-[55dvh] overflow-y-auto overscroll-contain rounded-t-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-1 text-white sm:inset-x-auto sm:bottom-auto sm:left-4 sm:top-44 sm:z-30 sm:max-h-[calc(100%-12rem)] sm:w-80 sm:rounded-2xl sm:pb-4 sm:pt-4 [@media(min-width:640px)_and_(max-height:560px)]:top-3 [@media(min-width:640px)_and_(max-height:560px)]:max-h-[calc(100%-1.5rem)]">
      {/* Phones: tap the handle to shrink the card and see the plot behind it. */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? "Show plot details" : "Hide plot details"}
        aria-expanded={!collapsed}
        className="mb-1 flex h-6 w-full items-center justify-center sm:hidden"
      >
        <span className="h-1 w-10 rounded-full bg-white/40" />
      </button>
      <div className={`flex items-start justify-between ${collapsed ? "" : "border-b border-white/10 pb-3"} sm:border-b sm:border-white/10 sm:pb-3`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-slate-900 shadow-md"
            style={{ background: getPlanColor(plot) }}
          >
            {plot.plotNumber.slice(0, 4)}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold">{named ? plot.recommendedConfig : `Plot ${plot.plotNumber}`}</h3>
            <p className="truncate text-xs text-slate-400">
              {plot.zoneType} · {residential ? `Block ${plot.block}` : plot.block}
            </p>
          </div>
        </div>
        <button onClick={() => selectPlot(null)} className="-m-1 p-2 text-slate-400 hover:text-white" aria-label="Close plot card">
          <X size={18} />
        </button>
      </div>

      <div className={collapsed ? "hidden sm:block" : ""}>
      {residential && showStatus && (
        <div
          className="mt-3 flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
          style={{ background: STATUS_COLORS[plot.status] }}
        >
          <span className="h-2 w-2 rounded-full bg-white" /> {plot.status}
        </div>
      )}

      <div className="my-3 grid grid-cols-2 gap-2.5 text-xs">
        <Tile label="Dimensions" value={dims} />
        <Tile label="Plot Area" value={`${plot.dimensions.sqft} Sq. Ft.`} accent />
        <div className="col-span-2">
          <Tile label="Facing / Road" value={`${plot.facingDirection} · ${plot.facingRoadWidth}`} />
        </div>
      </div>

      {plot.sides && (
        <div className="mb-3 grid grid-cols-4 gap-1.5 text-center text-[10px]">
          {(["front", "back", "left", "right"] as const).map((side) => (
            <div key={side} className="rounded-lg border border-white/5 bg-white/5 py-1.5">
              <div className="uppercase text-slate-400">{side}</div>
              <div className="font-semibold text-slate-200">{plot.sides?.[side]}</div>
            </div>
          ))}
        </div>
      )}

      {(residential || plot.buyerName) && (
        <div className="mb-3 rounded-xl border border-white/5 bg-white/5 p-2.5 text-xs">
          <div className="text-slate-400">{plot.dimensions.sqyd} sq yd</div>
          {residential && (
            <div className="mt-1 text-slate-400">
              Built-up {plot.builtUpArea} · {plot.recommendedConfig}
            </div>
          )}
          {plot.buyerName && (
            <div className="mt-1 text-slate-400">
              {plot.buyerName}
              {plot.bookingRef ? ` · ${plot.bookingRef}` : ""}
            </div>
          )}
        </div>
      )}

      <details className="mb-3 text-xs text-slate-300">
        <summary className="cursor-pointer select-none">Plot blueprint</summary>
        <div className="mt-2">
          <PlotBlueprint plot={plot} />
        </div>
      </details>

      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setRouteStart(plot.plotNumber);
              setPanel("search");
            }}
            className="flex items-center justify-center gap-1.5 min-h-11 rounded-xl border border-sky-400/30 bg-sky-500/20 px-3 py-2 text-xs sm:min-h-0 font-semibold text-sky-200 hover:bg-sky-500/30"
          >
            <MapPin size={14} /> Set Start
          </button>
          <button
            onClick={() => routeTo(routeStart === plot.plotNumber ? GATE_ID : routeStart, plot.plotNumber)}
            className="flex items-center justify-center gap-1.5 min-h-11 rounded-xl border border-emerald-400/30 bg-emerald-500/20 px-3 py-2 text-xs sm:min-h-0 font-semibold text-emerald-200 hover:bg-emerald-500/30"
          >
            <Navigation size={14} /> Route Here
          </button>
        </div>
        <button
          onClick={() => routeTo(GATE_ID, plot.plotNumber)}
          className="flex items-center justify-center gap-1.5 min-h-11 rounded-xl bg-linear-to-r from-amber-500 to-amber-600 px-3 py-2 text-xs sm:min-h-0 font-bold text-slate-950 shadow-lg hover:from-amber-400 hover:to-amber-500"
        >
          <Route size={14} /> Navigate from Main Gate
        </button>
        {isAdmin && (
          <button
            onClick={() => setEditingPlotId(plot.id)}
            className="flex items-center justify-center gap-1.5 min-h-11 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-amber-300 sm:min-h-0 hover:bg-white/20"
          >
            <Pencil size={14} /> Edit Plot Details
          </button>
        )}
      </div>
      </div>
    </div>
  );
}

function Tile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
      <span className="block text-[10px] uppercase text-slate-400">{label}</span>
      <span className={`text-sm font-bold ${accent ? "text-amber-300" : "text-white"}`}>
        {value}
      </span>
    </div>
  );
}
