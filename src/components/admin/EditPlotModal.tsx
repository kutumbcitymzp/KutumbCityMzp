"use client";

import { useState } from "react";
import {
  Modal,
  fieldInputClass,
  fieldLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import { dataProvider } from "@/lib/data";
import { resizedCoordinates } from "@/lib/resizePlot";
import type { Plot, PlotStatus } from "@/types/plot";

const STATUS_OPTIONS: PlotStatus[] = ["Available", "Sold", "Registry Done", "Sample"];

interface EditPlotModalProps {
  plot: Plot | null;
  onClose: () => void;
}

export function EditPlotModal({ plot, onClose }: EditPlotModalProps) {
  const { showToast } = useToast();
  const [form, setForm] = useState(() => toForm(plot));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!plot) return null;

  // Residential plots have numeric sizes, so their area follows from width x length.
  const sized = Number.isFinite(parseFloat(plot.dimensions.width));
  // Number, not parseFloat: "30abc" must be refused rather than saved as 30.
  const width = Number(form.width);
  const length = Number(form.length);
  const sqft = sized ? width * length : Number(form.sqft);
  const sizeValid = sized ? width > 0 && length > 0 : sqft > 0;
  const sqyd = sizeValid ? Math.round((sqft / 9) * 100) / 100 : 0;
  const grew = sized && (width > parseFloat(plot.dimensions.width) || length > parseFloat(plot.dimensions.length));

  async function handleSave() {
    if (!plot) return;
    if (!sizeValid) {
      setError(sized ? "Width and length must be numbers above 0." : "Sq Ft must be a number above 0.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const coordinates = sized ? resizedCoordinates(plot, width, length) : null;
      await dataProvider.updatePlot(plot.id, {
        status: form.status,
        dimensions: {
          width: sized ? `${width} ft` : plot.dimensions.width,
          length: sized ? `${length} ft` : plot.dimensions.length,
          sqft,
          sqyd,
        },
        ...(coordinates ? { coordinates } : {}),
        builtUpArea: form.builtUpArea,
        facingRoadWidth: form.facingRoadWidth,
        buyerName: form.buyerName || undefined,
        bookingRef: form.bookingRef || undefined,
      });
      showToast("Plot updated successfully");
      onClose();
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(
        code === "permission-denied"
          ? "Firebase refused this save. Check this account is an admin and the rules are published."
          : code === "not-found"
            ? "This plot isn't in Firebase yet. Load the plots first, using the button on the map."
            : `Could not save: ${(err as Error).message}`,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={!!plot} onClose={onClose} title={`Edit Plot ${plot.plotNumber}`}>
      <div className="flex flex-col gap-3">
        <Field label="Status">
          <select
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PlotStatus }))}
            className={fieldInputClass}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s} className="bg-zinc-900 text-white">
                {s}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          {sized && (
            <>
              <Field label="Width (ft)">
                <Input value={form.width} onChange={(v) => setForm((f) => ({ ...f, width: v }))} />
              </Field>
              <Field label="Length (ft)">
                <Input value={form.length} onChange={(v) => setForm((f) => ({ ...f, length: v }))} />
              </Field>
            </>
          )}
          <Field label="Sq Ft">
            {sized ? (
              <Input value={sizeValid ? String(sqft) : "-"} disabled />
            ) : (
              <Input value={form.sqft} onChange={(v) => setForm((f) => ({ ...f, sqft: v }))} />
            )}
          </Field>
          <Field label="Sq Yd">
            <Input value={sizeValid ? String(sqyd) : "-"} disabled />
          </Field>
        </div>
        {grew && (
          <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            Only this plot is resized. A larger plot can overlap its neighbours on the map, so check them too.
          </p>
        )}

        <Field label="Built-up Area">
          <Input value={form.builtUpArea} onChange={(v) => setForm((f) => ({ ...f, builtUpArea: v }))} />
        </Field>
        <Field label="Road Width">
          <Input value={form.facingRoadWidth} onChange={(v) => setForm((f) => ({ ...f, facingRoadWidth: v }))} />
        </Field>

        <Field label="Buyer Name">
          <Input value={form.buyerName} onChange={(v) => setForm((f) => ({ ...f, buyerName: v }))} />
        </Field>
        <Field label="Booking Ref">
          <Input value={form.bookingRef} onChange={(v) => setForm((f) => ({ ...f, bookingRef: v }))} />
        </Field>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="mt-2 flex justify-end gap-2">
          <button onClick={onClose} className={secondaryButtonClass}>
            Discard
          </button>
          <button onClick={handleSave} disabled={saving} className={primaryButtonClass}>
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function toForm(plot: Plot | null) {
  return {
    status: (plot?.status ?? "Available") as PlotStatus,
    width: String(parseFloat(plot?.dimensions.width ?? "") || ""),
    length: String(parseFloat(plot?.dimensions.length ?? "") || ""),
    sqft: String(plot?.dimensions.sqft ?? ""),
    builtUpArea: plot?.builtUpArea ?? "",
    facingRoadWidth: plot?.facingRoadWidth ?? "",
    buyerName: plot?.buyerName ?? "",
    bookingRef: plot?.bookingRef ?? "",
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className={fieldLabelClass}>
      {label}
      {children}
    </label>
  );
}

function Input({ value, onChange, disabled }: { value: string; onChange?: (v: string) => void; disabled?: boolean }) {
  return (
    <input
      value={value}
      readOnly={disabled}
      maxLength={120}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.value)}
      className={fieldInputClass}
    />
  );
}
