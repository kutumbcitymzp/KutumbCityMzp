import { isFirebaseConfigured } from "@/lib/firebaseApp";
import { firebaseDataProvider } from "./firebaseDataProvider";
import { mockDataProvider } from "./mockDataProvider";
import type { DataProvider } from "./types";

// Uses Firestore when the NEXT_PUBLIC_FIREBASE_* keys are set in .env.local; otherwise the mock.
export const dataProvider: DataProvider = isFirebaseConfigured() ? firebaseDataProvider : mockDataProvider;
export { hasLiveStatus } from "./types";
export type { DataProvider, PlotSource } from "./types";
