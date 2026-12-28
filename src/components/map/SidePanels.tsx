"use client";

import { BookOpen, Compass, Search, Waypoints, X } from "lucide-react";
import { useMemo, useState } from "react";
import { ALL_STATUSES, COMMERCIAL_COLOR, type PlotTypeInfo } from "@/lib/plotFilters";
import { isPhone } from "@/lib/responsive";
import { GATE_ID } from "@/lib/routing";
import { useAppStore } from "@/store/useAppStore";
import { STATUS_COLORS, type Plot } from "@/types/plot";

const BLOCKS: Record<string, string> = {
  "30x60": "Block C & E1-E2, E21-E22",
  "30x50": "Block A, B & E3-E4, E19-E20",
  "30x45": "Block D (right) & E5-E6, E17-E18",
  "25x45": "Block D (left: D9-D28)",
  "25x40": "Block E (E7-E16 & E23-E31)",
};

/** Search + route panel and the master-plan legend (opened from the bottom-right buttons). */
export function SidePanels({
  plots,
  types,
  onJumpToPlot,
}: {
  plots: Plot[];
  types: PlotTypeInfo[];
  onJumpToPlot: (plot: Plot) => void;
}) {
  const panel = useAppStore((s) => s.panel);
  if (panel === "search") return <SearchRoutePanel plots={plots} onJumpToPlot={onJumpToPlot} />;
  if (panel === "legend") return <LegendPanel types={types} />;
  return null;
}

function PanelShell({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  const setPanel = useAppStore((s) => s.setPanel);
  return (
    <div className="glass-panel absolute inset-x-0 bottom-0 z-45 max-h-[75dvh] overflow-y-auto overscroll-contain rounded-t-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-white sm:inset-x-auto sm:bottom-52 sm:right-20 sm:z-30 sm:max-h-[calc(100dvh-14rem)] sm:w-[min(24rem,calc(100%-6rem))] sm:rounded-2xl sm:pb-4 [@media(min-width:640px)_and_(max-height:560px)]:bottom-3 [@media(min-width:640px)_and_(max-height:560px)]:max-h-[calc(100%-1.5rem)]">
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="text-sm font-bold tracking-wide">{title}</h3>
        </div>
        <button onClick={() => setPanel(null)} aria-label="Close panel" className="-m-1 p-2 text-slate-400 hover:text-white">
          <X size={18} />
        </button>
      </div>
      {children}
    </div>
  );
}

const fieldClass =
  // 16px text on phones, because iOS zooms the page when focusing anything smaller.
  "w-full rounded-xl border border-white/15 bg-slate-900 px-2.5 py-2.5 text-base text-white outline-none focus:border-amber-400 sm:py-2 sm:text-xs";

function SearchRoutePanel({ plots, onJumpToPlot }: { plots: Plot[]; onJumpToPlot: (plot: Plot) => void }) {
  const routeStart = useAppStore((s) => s.routeStart);
  const setRouteStart = useAppStore((s) => s.setRouteStart);
  const routeEnd = useAppStore((s) => s.routeEnd);
  const setRouteEnd = useAppStore((s) => s.setRouteEnd);
  const setActiveRoute = useAppStore((s) => s.setActiveRoute);
  const setPanel = useAppStore((s) => s.setPanel);
  const [query, setQuery] = useState("");

  const q = query.trim().toUpperCase();
  const matches = useMemo(
    () => plots.filter((p) => p.plotNumber.toUpperCase().includes(q)).slice(0, 18),
    [plots, q],
  );
  const options = (
    <>
      <option value={GATE_ID}>Main Gate (35 ft entry)</option>
      {plots.map((p) => (
        <option key={p.id} value={p.plotNumber}>
          {p.zoneType === "Residential" ? p.plotNumber : p.recommendedConfig}
        </option>
      ))}
    </>
  );

  return (
    <PanelShell icon={<Compass size={16} className="text-amber-400" />} title="Plot Search & Routing">
      <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Quick plot search
      </label>
      <div className="relative">
        <input
          autoFocus={!isPhone()} // on phones the keyboard would cover the sheet straight away
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && matches[0]) onJumpToPlot(matches[0]);
          }}
          placeholder="Type plot no. (e.g. B24, C12, D30, E19)"
          className={`${fieldClass} pr-8 placeholder:text-slate-500`}
        />
        <Search size={13} className="pointer-events-none absolute right-3 top-2.5 text-slate-400" />
      </div>
      <div className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
        {matches.length === 0 && <span className="text-xs text-slate-400">No plots found</span>}
        {matches.map((p) => (
          <button
            key={p.id}
            onClick={() => onJumpToPlot(p)}
            className="min-h-9 rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold hover:bg-amber-400 hover:text-slate-950 sm:min-h-0 sm:px-2.5"
          >
            {p.plotNumber}
          </button>
        ))}
      </div>

      <div className="mt-3 border-t border-white/10 pt-3">
        <label className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
          <Waypoints size={13} /> Shortest route by road
        </label>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <div>
            <span className="mb-1 block text-[10px] text-slate-400">Start</span>
            <select value={routeStart} onChange={(e) => setRouteStart(e.target.value)} className={fieldClass}>
              {options}
            </select>
          </div>
          <div>
            <span className="mb-1 block text-[10px] text-slate-400">Destination</span>
            <select value={routeEnd} onChange={(e) => setRouteEnd(e.target.value)} className={fieldClass}>
              {options}
            </select>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            disabled={routeStart === routeEnd}
            onClick={() => {
              setActiveRoute({ from: routeStart, to: routeEnd });
              if (isPhone()) setPanel(null); // show the route instead of the sheet
            }}
            className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 shadow-lg hover:bg-emerald-400 disabled:opacity-40"
          >
            Find Route
          </button>
          <button
            onClick={() => setActiveRoute(null)}
            className="rounded-xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/20"
          >
            Reset
          </button>
        </div>
      </div>
    </PanelShell>
  );
}

function LegendPanel({ types }: { types: PlotTypeInfo[] }) {
  return (
    <PanelShell icon={<BookOpen size={16} className="text-amber-400" />} title="Kutumb City Master Plan Legend">
      <div className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
        {types.map((t) => (
          <Row key={t.key} color={t.color} name={BLOCKS[t.key] ?? t.key} value={t.label} />
        ))}
        <Row color={COMMERCIAL_COLOR} name="Commercial hub (main spine)" value="1500 - 3000 sq.ft" />
        <div className="space-y-1 border-t border-white/10 pt-2 text-[11px] text-slate-300">
          <div>
            <strong>Roads:</strong> 35 ft main spine, 30 ft arterial, 25 ft internal
          </div>
          <div>
            <strong>Amenities:</strong> Park 1, Park 2, Kids Zone, Farmhouse & Office, Temple
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

function Row({ color, name, value }: { color: string; name: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-white/5 p-2">
      <div className="flex items-center gap-2.5">
        <span className="h-4 w-4 shrink-0 rounded border border-white/30" style={{ background: color }} />
        <span className="font-medium">{name}</span>
      </div>
      <span className="shrink-0 font-semibold text-amber-300">{value}</span>
    </div>
  );
}

/** Status colours key, shown while the Status toggle is on. */
export function StatusLegend() {
  const mode = useAppStore((s) => s.colorMode);
  // The plot card and filters open on the left on larger screens, so the key moves beside them.
  const leftPanelOpen = useAppStore((s) => s.selectedPlotId !== null || s.filtersOpen);
  if (mode !== "status") return null;
  return (
    <ul
      className={`glass-pill pointer-events-none absolute bottom-48 left-3 z-20 flex flex-col gap-1 rounded-2xl px-3 py-2 text-[10px] font-medium text-white sm:bottom-22 sm:gap-1.5 sm:text-xs ${
        leftPanelOpen ? "sm:left-101" : "sm:left-4"
      }`}
    >
      {ALL_STATUSES.map((s) => (
        <li key={s} className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ background: STATUS_COLORS[s] }} />
          {s}
        </li>
      ))}
    </ul>
  );
}
