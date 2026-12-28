import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  deleteField,
  doc,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { firebaseAuth, firestore } from "@/lib/firebaseApp";
import type { Plot, PlotPatch } from "@/types/plot";
import { buildMockPlots } from "./mockPlots";
import type { DataProvider, PlotSource } from "./types";

const TOWNSHIP_ID = process.env.NEXT_PUBLIC_TOWNSHIP_ID ?? "kutumb-city-mirzapur";
const PLOTS_PATH = `townships/${TOWNSHIP_ID}/plots`;
/** Buyer details live apart from public plot data, readable by admins only. */
const PRIVATE_PATH = `townships/${TOWNSHIP_ID}/plotPrivate`;

// Firestore does not allow nested arrays, so polygon rings are stored as [{lng, lat}, ...].
type StoredPlot = Omit<Plot, "coordinates" | "updatedAt"> & {
  coordinates: { lng: number; lat: number }[];
  updatedAt: string | Timestamp | null;
};

function fromStored(data: StoredPlot): Plot {
  const at = data.updatedAt;
  return {
    ...data,
    coordinates: data.coordinates.map((c) => [c.lng, c.lat] as [number, number]),
    updatedAt: typeof at === "string" ? at : (at?.toDate().toISOString() ?? ""),
  };
}

/** One bad record must not take down the whole map for every visitor. */
function usablePlots(docs: { id: string; data: () => unknown }[]): Plot[] {
  const plots: Plot[] = [];
  for (const d of docs) {
    const data = d.data() as Partial<StoredPlot>;
    if (Array.isArray(data.coordinates) && data.coordinates.length >= 3 && data.dimensions && data.plotNumber) {
      plots.push(fromStored(data as StoredPlot));
    } else {
      console.warn("Skipping a plot record with missing fields:", d.id);
    }
  }
  return plots;
}

const toStoredRing = (ring: [number, number][]) => ring.map(([lng, lat]) => ({ lng, lat }));

/**
 * The master-plan layout with nothing invented about sales: every plot Available and no buyers.
 * Shown until Firestore has plots, and it is what the admin's "load plots" button saves.
 * Built-up areas are still placeholders for the admin to correct.
 */
function builtInPlots(): Plot[] {
  return buildMockPlots().map((plot) => {
    const clean: Plot = { ...plot, status: "Available" };
    delete clean.buyerName;
    delete clean.bookingRef;
    return clean;
  });
}

export const firebaseDataProvider: DataProvider = {
  async getPlots() {
    const snap = await getDocs(collection(firestore(), PLOTS_PATH));
    return usablePlots(snap.docs);
  },

  subscribeToPlots(callback) {
    let publicPlots: Plot[] = builtInPlots();
    let source: PlotSource = "loading";
    let privateData = new Map<string, Pick<Plot, "buyerName" | "bookingRef">>();
    let stopPrivate: (() => void) | null = null;

    const emit = () => {
      callback(
        publicPlots.map((p) => ({ ...p, ...privateData.get(p.id) })),
        source,
      );
    };
    emit(); // the map always has plots immediately, whatever Firebase does next

    const stopPublic = onSnapshot(
      collection(firestore(), PLOTS_PATH),
      // Tells us when an offline answer is later confirmed by the server.
      { includeMetadataChanges: true },
      (snap) => {
        // Offline, Firestore answers "empty" from its local cache. That doesn't mean there are no plots.
        if (snap.empty) source = snap.metadata.fromCache ? "blocked" : "empty";
        else source = "firestore";
        publicPlots = snap.empty ? builtInPlots() : usablePlots(snap.docs);
        emit();
      },
      (err) => {
        console.warn("Firestore unavailable, showing the built-in layout:", err.code);
        source = "blocked";
        publicPlots = builtInPlots();
        emit();
      },
    );

    // Only admins may read buyer details; for everyone else this is refused, which is expected.
    const stopAuth = onAuthStateChanged(firebaseAuth(), (user) => {
      stopPrivate?.();
      stopPrivate = null;
      privateData = new Map();
      emit();
      if (!user) return;
      stopPrivate = onSnapshot(
        collection(firestore(), PRIVATE_PATH),
        (snap) => {
          privateData = new Map(snap.docs.map((d) => [d.id, d.data() as Pick<Plot, "buyerName" | "bookingRef">]));
          emit();
        },
        () => {},
      );
    });

    return () => {
      stopPublic();
      stopAuth();
      stopPrivate?.();
    };
  },

  async updatePlot(id: string, patch: PlotPatch) {
    const db = firestore();
    const { buyerName, bookingRef, coordinates, ...rest } = patch;
    const batch = writeBatch(db);

    // Firestore rejects undefined values, so they are left out of the public update.
    const publicUpdate: Record<string, unknown> = { updatedAt: serverTimestamp() };
    for (const [key, value] of Object.entries(rest)) {
      if (value !== undefined) publicUpdate[key] = value;
    }
    if (coordinates) publicUpdate.coordinates = toStoredRing(coordinates);
    batch.update(doc(db, PLOTS_PATH, id), publicUpdate);

    if ("buyerName" in patch || "bookingRef" in patch) {
      batch.set(
        doc(db, PRIVATE_PATH, id),
        { buyerName: buyerName || deleteField(), bookingRef: bookingRef || deleteField() },
        { merge: true },
      );
    }
    await batch.commit();
  },
};

/** One-time load of the layout into Firestore. Needs an admin login. Returns the number saved. */
export async function seedPlots(): Promise<number> {
  const db = firestore();
  // Seeding marks every plot Available, so it must never run over real sales data.
  const existing = await getDocsFromServer(query(collection(db, PLOTS_PATH), limit(1)));
  if (!existing.empty) throw new Error("Firebase already has plots, so nothing was changed.");
  const plots = builtInPlots();
  for (let i = 0; i < plots.length; i += 400) {
    const batch = writeBatch(db);
    for (const plot of plots.slice(i, i + 400)) {
      batch.set(doc(db, PLOTS_PATH, plot.id), { ...plot, coordinates: toStoredRing(plot.coordinates) });
    }
    await batch.commit();
  }
  return plots.length;
}
