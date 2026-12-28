import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-4 bg-[#0f1419] p-8 text-center text-slate-200">
      <h1 className="font-serif text-xl font-bold tracking-wide text-amber-300">Page not found</h1>
      <p className="max-w-sm text-sm">This page doesn&apos;t exist.</p>
      <Link href="/" className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400">
        Open the township map
      </Link>
    </main>
  );
}
