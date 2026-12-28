"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import type { PlotSource } from "@/lib/data";
import { seedPlots } from "@/lib/data/firebaseDataProvider";
import { useAppStore } from "@/store/useAppStore";

/** Admin-only notice while Firestore holds no plots, with a one-time button to load them. */
export function SeedBanner({ source, plotCount }: { source: PlotSource; plotCount: number }) {
  const isAdmin = useAppStore((s) => s.isAdmin);
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!isAdmin || (source !== "empty" && source !== "blocked")) return null;

  async function load() {
    setBusy(true);
    setError("");
    try {
      const saved = await seedPlots();
      showToast(`Loaded ${saved} plots into Firebase`);
    } catch (err) {
      setError((err as { code?: string }).code ?? (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="glass-panel absolute left-1/2 top-36 z-30 w-[min(30rem,calc(100%-2rem))] -translate-x-1/2 rounded-2xl p-4 text-sm text-white">
      {source === "blocked" ? (
        <p>
          Firebase can&apos;t be reached or is refusing access, so the built-in layout is showing and sales statuses are
          hidden. Check your connection and that the Firestore rules are published, then reload.
        </p>
      ) : (
        <>
          <p>
            Firebase has no plots yet, so the built-in layout is showing. Load it once to start editing. Every plot
            starts as Available, and built-up areas are placeholders for you to correct.
          </p>
          <button
            onClick={load}
            disabled={busy}
            className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            {busy ? "Loading..." : `Load ${plotCount} plots into Firebase`}
          </button>
        </>
      )}
      {error && <p className="mt-2 text-red-300">Could not load plots: {error}</p>}
    </div>
  );
}
