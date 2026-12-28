"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useMemo } from "react";
import {
  ALL_STATUSES,
  ALL_ZONES,
  type PlotTypeInfo,
} from "@/lib/plotFilters";
import { useAppStore } from "@/store/useAppStore";
import { STATUS_COLORS, type Plot } from "@/types/plot";

const BINS = 24;
const fmt = (n: number) => `${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })} ft²`;

export function FilterPanel({ plots, types }: { plots: Plot[]; types: PlotTypeInfo[] }) {
  const open = useAppStore((s) => s.filtersOpen);
  const setOpen = useAppStore((s) => s.setFiltersOpen);
  const filters = useAppStore((s) => s.filters);
  const toggleStatus = useAppStore((s) => s.toggleStatus);
  const toggleZone = useAppStore((s) => s.toggleZone);
  const toggleType = useAppStore((s) => s.toggleType);
  const setArea = useAppStore((s) => s.setArea);
  const resetFilters = useAppStore((s) => s.resetFilters);

  const { min, max, bars } = useMemo(() => {
    const areas = plots.map((p) => p.dimensions.sqft);
    const lo = areas.length ? Math.floor(Math.min(...areas)) : 0;
    const hi = areas.length ? Math.ceil(Math.max(...areas)) : 1;
    const span = Math.max(hi - lo, 1);
    const counts = new Array<number>(BINS).fill(0);
    for (const a of areas) counts[Math.min(BINS - 1, Math.floor(((a - lo) / span) * BINS))]++;
    const peak = Math.max(...counts, 1);
    return { min: lo, max: hi, bars: counts.map((c) => c / peak) };
  }, [plots]);

  if (!open) return null;

  const [lo, hi] = filters.area ?? [min, max];
  const span = Math.max(max - min, 1);
  const pct = (v: number) => ((v - min) / span) * 100;

  function setRange(nextLo: number, nextHi: number) {
    const a = Math.min(nextLo, nextHi);
    const b = Math.max(nextLo, nextHi);
    setArea(a <= min && b >= max ? null : [a, b]);
  }

  return (
    <div className="absolute inset-x-0 bottom-0 z-45 flex max-h-[75dvh] flex-col rounded-t-3xl border border-white/10 bg-zinc-900/95 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-zinc-100 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:bottom-auto sm:left-4 sm:top-44 sm:z-30 sm:max-h-[calc(100%-12rem)] sm:w-[min(24rem,calc(100%-2rem))] sm:rounded-3xl sm:bg-zinc-900/85 sm:p-5 [@media(min-width:640px)_and_(max-height:560px)]:top-3 [@media(min-width:640px)_and_(max-height:560px)]:max-h-[calc(100%-1.5rem)]">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3 text-lg font-semibold">
          <SlidersHorizontal size={20} /> Filters
        </div>
        <div className="flex items-center gap-4">
          <button onClick={resetFilters} className="text-sm text-zinc-300 hover:text-white">
            Reset
          </button>
          <button onClick={() => setOpen(false)} aria-label="Close filters" className="text-zinc-300 hover:text-white">
            <X size={22} />
          </button>
        </div>
      </div>

      <div className="space-y-6 overflow-y-auto pr-1">
        <section>
          <h3 className="mb-2 font-semibold">Area</h3>
          <div className="mb-2 flex items-center justify-end gap-2 text-xs">
            <span className="rounded-md bg-white/10 px-2 py-0.5">{fmt(lo)}</span>
            <span>-</span>
            <span className="rounded-md bg-white/10 px-2 py-0.5">{fmt(hi)}</span>
          </div>
          <div className="flex h-20 items-end gap-[3px]">
            {bars.map((b, i) => {
              const binStart = min + (i / BINS) * span;
              const inRange = binStart + span / BINS >= lo && binStart <= hi;
              return (
                <div
                  key={i}
                  className={`flex-1 rounded-t-sm ${inRange ? "bg-lime-600/80" : "bg-zinc-600/50"}`}
                  style={{ height: `${Math.max(b * 100, b > 0 ? 6 : 2)}%` }}
                />
              );
            })}
          </div>
          <div className="relative mt-1 h-6">
            <div className="absolute top-1/2 h-1.5 w-full -translate-y-1/2 rounded-full bg-zinc-700" />
            <div
              className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-lime-400"
              style={{ left: `${pct(lo)}%`, width: `${pct(hi) - pct(lo)}%` }}
            />
            {[lo, hi].map((value, idx) => (
              <input
                key={idx}
                type="range"
                min={min}
                max={max}
                step={1}
                value={value}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (idx === 0) setRange(v, hi);
                  else setRange(lo, v);
                }}
                aria-label={idx === 0 ? "Minimum area" : "Maximum area"}
                className="dual-range pointer-events-none absolute inset-0 h-6 w-full appearance-none bg-transparent"
              />
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 font-semibold">Plot Type</h3>
          <div className="flex flex-wrap gap-2">
            {types.map((t) => (
              <Chip key={t.key} active={filters.types.includes(t.key)} color={t.color} onClick={() => toggleType(t.key)}>
                {t.label}
              </Chip>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 font-semibold">Zone</h3>
          <div className="flex flex-wrap gap-2">
            {ALL_ZONES.map((z) => (
              <Chip key={z} active={filters.zones.includes(z)} onClick={() => toggleZone(z)}>
                {z}
              </Chip>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 font-semibold">Status</h3>
          <div className="flex flex-wrap gap-2">
            {ALL_STATUSES.map((s) => (
              <Chip key={s} active={filters.statuses.includes(s)} color={STATUS_COLORS[s]} onClick={() => toggleStatus(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Chip({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean;
  color?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      style={color ? { color } : undefined}
      className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
        active ? "bg-white/25 ring-1 ring-white/40" : "bg-white/10 hover:bg-white/15"
      } ${color ? "" : "text-zinc-100"}`}
    >
      {children}
    </button>
  );
}
