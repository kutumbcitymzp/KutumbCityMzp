"use client";

import type { PlotSource } from "@/lib/data";
import { useAppStore } from "@/store/useAppStore";

/** Tells visitors when sales statuses are hidden. Admins get the SeedBanner instead. */
export function LiveDataNotice({ source }: { source: PlotSource }) {
  const isAdmin = useAppStore((s) => s.isAdmin);
  if (isAdmin || (source !== "blocked" && source !== "empty")) return null;
  return (
    <p
      role="status"
      className="glass-pill pointer-events-none absolute left-3 right-16 top-36 z-20 rounded-2xl px-3 py-2 text-center text-xs text-slate-100 sm:left-1/2 sm:right-auto sm:top-4 sm:w-max sm:max-w-md sm:-translate-x-1/2"
    >
      Plot availability can&apos;t be loaded right now. The layout and plot sizes are still shown.
    </p>
  );
}
