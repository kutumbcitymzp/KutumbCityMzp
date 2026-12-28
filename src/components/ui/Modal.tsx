"use client";

import { X } from "lucide-react";
import { ReactNode, useEffect } from "react";

/** Shared form styles, matching the dark and gold controls on the map. */
export const fieldLabelClass = "flex flex-col gap-1.5 text-xs font-semibold text-zinc-300";
export const fieldInputClass =
  "w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-base font-normal sm:text-sm text-white scheme-dark outline-none placeholder:text-zinc-500 focus:border-amber-400 disabled:bg-white/[0.02] disabled:text-zinc-400";
export const primaryButtonClass =
  "rounded-xl bg-linear-to-r from-amber-500 to-amber-600 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg hover:from-amber-400 hover:to-amber-500 disabled:opacity-50";
export const secondaryButtonClass =
  "rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/20";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function Modal({ open, onClose, title, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className="glass-panel w-full max-w-md rounded-t-3xl text-zinc-100 sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-serif text-lg font-bold tracking-wide text-amber-300">{title}</h2>
          <button
            onClick={onClose}
            className="-m-1 rounded-full p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[80dvh] overflow-y-auto overscroll-contain px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:max-h-[75dvh] sm:pb-4">{children}</div>
      </div>
    </div>
  );
}
