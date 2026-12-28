import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { firestore, isFirebaseConfigured } from "@/lib/firebaseApp";

/**
 * Site gallery, kept entirely on Firebase's free plan (no card, so no Cloud Storage).
 * Photos are compressed and stored as text inside Firestore records:
 * - gallery/{id}:     caption, order and a small thumbnail, read when the gallery opens
 * - galleryFull/{id}: the full-size copy, read only when someone opens that photo
 * Videos are YouTube links, so no video data is stored at all.
 * Everyone can view; only admins can change (see firestore.rules).
 * Without Firebase keys it runs in memory, like the demo plot data.
 */
export interface GalleryItem {
  id: string;
  kind: "image" | "video";
  /** Photo thumbnail, or the video's YouTube thumbnail. */
  url: string;
  /** YouTube video id, for videos. */
  videoId?: string;
  caption: string;
  width: number;
  height: number;
}

const TOWNSHIP_ID = process.env.NEXT_PUBLIC_TOWNSHIP_ID ?? "kutumb-city-mirzapur";
const GALLERY_PATH = `townships/${TOWNSHIP_ID}/gallery`;
const FULL_PATH = `townships/${TOWNSHIP_ID}/galleryFull`;

const MAX_INPUT_BYTES = 30 * 1024 * 1024;
const THUMB_SIDE = 400;
/** A Firestore record holds at most 1 MiB, so full-size photos stay safely under that. */
const MAX_FULL_CHARS = 1_000_000;
/** Tried in order until the photo fits: [longest side in pixels, JPEG quality]. */
const FULL_ATTEMPTS: [number, number][] = [
  [1600, 0.78],
  [1600, 0.65],
  [1280, 0.65],
  [1024, 0.6],
  [800, 0.55],
];

/** Videos come first, as in the gallery design; otherwise newest first. */
function videosFirst(items: GalleryItem[]): GalleryItem[] {
  return [...items.filter((i) => i.kind === "video"), ...items.filter((i) => i.kind !== "video")];
}

function encode(bitmap: ImageBitmap, side: number, quality: number) {
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("couldn't be processed");
  ctx.fillStyle = "#ffffff"; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return { data: canvas.toDataURL("image/jpeg", quality), width: canvas.width, height: canvas.height };
}

/** Makes the thumbnail and the full-size copy, compressing until the copy fits in one record. */
async function prepareImage(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("isn't an image");
  if (file.size > MAX_INPUT_BYTES) throw new Error("is larger than 30 MB");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file); // also applies the phone's rotation setting
  } catch {
    throw new Error("couldn't be read. Please use a JPG, PNG or WebP photo");
  }
  try {
    for (const [side, quality] of FULL_ATTEMPTS) {
      const full = encode(bitmap, side, quality);
      if (full.data.length <= MAX_FULL_CHARS) {
        return { thumb: encode(bitmap, THUMB_SIDE, 0.6).data, full: full.data, width: full.width, height: full.height };
      }
    }
    throw new Error("is too detailed to compress enough");
  } finally {
    bitmap.close();
  }
}

/** The video id from any usual YouTube link, or null if it isn't one. */
export function parseYouTubeId(link: string): string | null {
  try {
    const url = new URL(link.trim());
    const host = url.hostname.replace(/^(www|m)\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const parts = url.pathname.split("/").filter(Boolean);
      id = parts[0] === "watch" ? url.searchParams.get("v") : ["shorts", "embed", "live"].includes(parts[0]) ? parts[1] : null;
    }
    return id && /^[\w-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function videoFields(videoId: string) {
  return {
    kind: "video" as const,
    videoId,
    url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    caption: "",
    width: 480,
    height: 360,
  };
}

/** Turns a Firebase failure into something an admin can act on. */
export function galleryErrorMessage(err: unknown): string {
  const code = (err as { code?: string }).code ?? "";
  if (code === "permission-denied") {
    return "Firebase refused this. Check you're logged in as an admin and the latest Firestore rules are published.";
  }
  if (code === "resource-exhausted") {
    return "Firebase's free daily limit has been reached. Please try again tomorrow.";
  }
  return (err as Error).message || "Something went wrong.";
}

type Listener = (items: GalleryItem[]) => void;

interface GalleryProvider {
  subscribe(callback: Listener, onError: (err: unknown) => void): () => void;
  upload(file: File): Promise<void>;
  addVideo(videoId: string): Promise<void>;
  /** The full-size photo for the viewer. */
  getFull(item: GalleryItem): Promise<string>;
  updateCaption(id: string, caption: string): Promise<void>;
  remove(item: GalleryItem): Promise<void>;
}

const firebaseGallery: GalleryProvider = {
  subscribe(callback, onError) {
    const q = query(collection(firestore(), GALLERY_PATH), orderBy("createdAt", "desc"));
    return onSnapshot(
      q,
      (snap) => callback(videosFirst(snap.docs.map((d) => ({ ...(d.data() as Omit<GalleryItem, "id">), id: d.id })))),
      onError,
    );
  },

  async upload(file) {
    const { thumb, full, width, height } = await prepareImage(file);
    const db = firestore();
    const record = doc(collection(db, GALLERY_PATH));
    // Saved together, so a failure can't leave a thumbnail without its photo.
    const batch = writeBatch(db);
    batch.set(doc(db, FULL_PATH, record.id), { data: full });
    batch.set(record, { kind: "image", url: thumb, caption: "", width, height, createdAt: serverTimestamp() });
    await batch.commit();
  },

  async addVideo(videoId) {
    await setDoc(doc(collection(firestore(), GALLERY_PATH)), { ...videoFields(videoId), createdAt: serverTimestamp() });
  },

  async getFull(item) {
    const snap = await getDoc(doc(firestore(), FULL_PATH, item.id));
    return (snap.data()?.data as string | undefined) ?? item.url;
  },

  async updateCaption(id, caption) {
    await updateDoc(doc(firestore(), GALLERY_PATH, id), { caption });
  },

  async remove(item) {
    const db = firestore();
    const batch = writeBatch(db);
    batch.delete(doc(db, GALLERY_PATH, item.id));
    if (item.kind === "image") batch.delete(doc(db, FULL_PATH, item.id));
    await batch.commit();
  },
};

/** Demo mode only: items last until the page is reloaded. */
function memoryGallery(): GalleryProvider {
  let items: GalleryItem[] = [];
  const fullSize = new Map<string, string>();
  const listeners = new Set<Listener>();
  const notify = () => listeners.forEach((l) => l(videosFirst(items)));
  return {
    subscribe(callback) {
      listeners.add(callback);
      callback(videosFirst(items));
      return () => listeners.delete(callback);
    },
    async upload(file) {
      const { thumb, full, width, height } = await prepareImage(file);
      const id = crypto.randomUUID();
      fullSize.set(id, full);
      items = [{ id, kind: "image", url: thumb, caption: "", width, height }, ...items];
      notify();
    },
    async addVideo(videoId) {
      items = [{ ...videoFields(videoId), id: crypto.randomUUID() }, ...items];
      notify();
    },
    async getFull(item) {
      return fullSize.get(item.id) ?? item.url;
    },
    async updateCaption(id, caption) {
      items = items.map((i) => (i.id === id ? { ...i, caption } : i));
      notify();
    },
    async remove(item) {
      fullSize.delete(item.id);
      items = items.filter((i) => i.id !== item.id);
      notify();
    },
  };
}

export const gallery: GalleryProvider = isFirebaseConfigured() ? firebaseGallery : memoryGallery();
