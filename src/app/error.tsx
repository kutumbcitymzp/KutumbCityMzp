"use client";

import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-4 bg-[#0f1419] p-8 text-center text-slate-200">
      <h1 className="font-serif text-xl font-bold tracking-wide text-amber-300">Something went wrong</h1>
      <p className="max-w-sm text-sm">The township map hit a problem. Please try again.</p>
      <button
        onClick={() => retry()}
        className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
      >
        Try again
      </button>
    </main>
  );
}
