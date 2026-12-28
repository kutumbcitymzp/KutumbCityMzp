"use client";

import { ChevronLeft, ChevronRight, ImagePlus, Link2, Play, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { gallery, galleryErrorMessage, parseYouTubeId, type GalleryItem } from "@/lib/data/gallery";
import { useAppStore } from "@/store/useAppStore";

/** Opened by the Gallery button. Everyone can browse; admins also add, caption and delete. */
export function GalleryModal() {
  const open = useAppStore((s) => s.panel === "gallery");
  return open ? <Gallery /> : null;
}

function Gallery() {
  const setPanel = useAppStore((s) => s.setPanel);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const { showToast } = useToast();
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [videoLink, setVideoLink] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(
    () =>
      gallery.subscribe(
        (next) => {
          setItems(next);
          setLoadFailed(false);
        },
        (err) => {
          console.warn("Gallery unavailable:", (err as { code?: string }).code ?? err);
          setItems([]);
          setLoadFailed(true);
        },
      ),
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && viewing === null) setPanel(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewing, setPanel]);

  async function addPhotos(files: FileList) {
    setError("");
    const list = [...files];
    const problems: string[] = [];
    let added = 0;
    for (const [i, file] of list.entries()) {
      try {
        setProgress(`Uploading ${i + 1} of ${list.length}...`);
        await gallery.upload(file);
        added++;
      } catch (err) {
        problems.push(`${file.name} ${galleryErrorMessage(err)}`);
      }
    }
    setProgress(null);
    if (problems.length) setError(problems.join(" "));
    if (added) showToast(`Added ${added} photo${added === 1 ? "" : "s"}`);
  }

  async function addVideo() {
    const id = parseYouTubeId(videoLink);
    if (!id) {
      setError("That doesn't look like a YouTube link.");
      return;
    }
    setError("");
    try {
      await gallery.addVideo(id);
      setVideoLink("");
      showToast("Video added");
    } catch (err) {
      setError(galleryErrorMessage(err));
    }
  }

  async function remove(item: GalleryItem) {
    if (!window.confirm(`Delete this ${item.kind === "video" ? "video" : "photo"} from the gallery?`)) return;
    setError("");
    try {
      await gallery.remove(item);
      showToast("Deleted");
    } catch (err) {
      setError(galleryErrorMessage(err));
    }
  }

  async function saveCaption(item: GalleryItem, caption: string) {
    if (caption === item.caption) return;
    try {
      await gallery.updateCaption(item.id, caption);
    } catch (err) {
      setError(galleryErrorMessage(err));
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) setPanel(null);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gallery"
        className="relative flex h-[92dvh] w-full max-w-6xl flex-col rounded-t-3xl border border-white/15 bg-[#121212] text-white shadow-2xl sm:h-[92dvh] sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-center justify-end gap-2 px-4 pb-2 pt-3 sm:px-6 sm:pt-4">
          <h2 className="mr-auto font-serif text-base font-bold tracking-wide text-amber-300 sm:text-lg">Gallery</h2>
          {isAdmin && (
            <button
              onClick={() => fileInput.current?.click()}
              disabled={progress !== null}
              className="flex min-h-10 items-center gap-1.5 rounded-xl bg-linear-to-r from-amber-500 to-amber-600 px-3 text-xs font-bold text-slate-950 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50"
            >
              <ImagePlus size={15} /> Add photos
            </button>
          )}
          <button onClick={() => setPanel(null)} aria-label="Close gallery" className="p-2 text-white/80 hover:text-white">
            <X size={28} />
          </button>
        </div>

        {isAdmin && (
          <div className="shrink-0 space-y-2 px-4 pb-2 sm:px-6">
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) void addPhotos(e.target.files);
                e.target.value = ""; // lets the same file be picked again
              }}
            />
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void addVideo();
              }}
            >
              <div className="relative min-w-0 flex-1">
                <Link2 size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={videoLink}
                  onChange={(e) => setVideoLink(e.target.value)}
                  placeholder="Paste a YouTube link to add a video"
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-2 pl-8 pr-3 text-base outline-none placeholder:text-zinc-500 focus:border-amber-400 sm:text-xs"
                />
              </div>
              <button type="submit" className="min-h-10 rounded-xl bg-white/10 px-3 text-xs font-semibold hover:bg-white/20">
                Add video
              </button>
            </form>
            {progress && <p className="text-xs text-amber-300">{progress}</p>}
          </div>
        )}
        {error && <p className="shrink-0 px-4 pb-2 text-xs text-red-400 sm:px-6">{error}</p>}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
          {items === null && <p className="py-16 text-center text-sm text-slate-400">Loading...</p>}
          {items?.length === 0 && (
            <p className="py-16 text-center text-sm text-slate-400">
              {loadFailed
                ? isAdmin
                  ? "Firebase is refusing access to the gallery. Publish the latest Firestore rules, then reload."
                  : "The gallery can't be loaded right now."
                : isAdmin
                  ? "No photos yet. Use Add photos to start the gallery."
                  : "Photos will appear here soon."}
            </p>
          )}
          {items && items.length > 0 && (
            <div className="columns-2 gap-2 sm:gap-3 md:columns-3 lg:columns-4">
              {items.map((item, i) => (
                <Tile
                  key={item.id}
                  item={item}
                  isAdmin={isAdmin}
                  onOpen={() => setViewing(i)}
                  onDelete={() => void remove(item)}
                  onCaption={(text) => void saveCaption(item, text)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {viewing !== null && items?.[viewing] && (
        <Viewer items={items} index={viewing} onChange={setViewing} onClose={() => setViewing(null)} />
      )}
    </div>
  );
}

function Tile({
  item,
  isAdmin,
  onOpen,
  onDelete,
  onCaption,
}: {
  item: GalleryItem;
  isAdmin: boolean;
  onOpen: () => void;
  onDelete: () => void;
  onCaption: (text: string) => void;
}) {
  const label = item.caption || (item.kind === "video" ? "Play video" : "View photo");
  return (
    <figure className="mb-2 break-inside-avoid sm:mb-3">
      <div className="group relative overflow-hidden rounded-xl border border-amber-200/25 bg-black">
        <button onClick={onOpen} aria-label={label} className="block w-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- sources come from Firestore and YouTube at runtime */}
          <img
            src={item.url}
            alt={item.caption || (item.kind === "video" ? "Kutumb City video" : "Kutumb City photo")}
            width={item.width}
            height={item.height}
            loading="lazy"
            className="block h-auto w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {item.kind === "video" && (
            <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-lime-600/85 shadow-lg sm:h-14 sm:w-14">
              <Play size={22} className="ml-0.5 fill-white text-white" />
            </span>
          )}
        </button>
        {isAdmin && (
          <button
            onClick={onDelete}
            aria-label="Delete from gallery"
            className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-lg bg-black/70 text-white hover:bg-red-600"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
      {isAdmin ? (
        <input
          defaultValue={item.caption}
          onBlur={(e) => onCaption(e.target.value.trim())}
          placeholder="Add a caption"
          aria-label="Caption"
          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-base outline-none placeholder:text-zinc-500 focus:border-amber-400 sm:text-xs"
        />
      ) : (
        item.caption && <figcaption className="mt-1 px-0.5 text-xs text-slate-300">{item.caption}</figcaption>
      )}
    </figure>
  );
}

/** Full-screen view with previous/next by button, arrow key or swipe. */
function Viewer({
  items,
  index,
  onChange,
  onClose,
}: {
  items: GalleryItem[];
  index: number;
  onChange: (index: number) => void;
  onClose: () => void;
}) {
  const item = items[index];
  const count = items.length;
  const touchStart = useRef<number | null>(null);
  // Shows the thumbnail at once, then swaps in the full-size photo when it arrives.
  const [full, setFull] = useState<{ id: string; src: string } | null>(null);
  useEffect(() => {
    if (item.kind !== "image") return;
    let current = true;
    gallery
      .getFull(item)
      .then((src) => {
        if (current) setFull({ id: item.id, src });
      })
      .catch(() => {}); // the thumbnail stays on screen
    return () => {
      current = false;
    };
  }, [item]);
  const previous = () => onChange((index - 1 + count) % count);
  const next = () => onChange((index + 1) % count);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onChange((index - 1 + count) % count);
      if (e.key === "ArrowRight") onChange((index + 1) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, count, onChange, onClose]);

  const arrow =
    "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/90";

  return (
    <div
      className="fixed inset-0 z-55 flex flex-col bg-black"
      onTouchStart={(e) => {
        touchStart.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStart.current === null) return;
        const moved = e.changedTouches[0].clientX - touchStart.current;
        touchStart.current = null;
        if (Math.abs(moved) > 50) onChange((index + (moved < 0 ? 1 : -1) + count) % count);
      }}
    >
      <div className="flex shrink-0 items-center justify-between px-4 py-2 text-sm text-white/80">
        <span>
          {index + 1} / {count}
        </span>
        <button onClick={onClose} aria-label="Close" className="p-2 hover:text-white">
          <X size={26} />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {count > 1 && (
          <button onClick={previous} aria-label="Previous" className={`${arrow} left-2 sm:left-4`}>
            <ChevronLeft size={24} />
          </button>
        )}
        {item.kind === "video" ? (
          <iframe
            key={item.id}
            src={`https://www.youtube-nocookie.com/embed/${item.videoId}?autoplay=1&rel=0`}
            title={item.caption || "Kutumb City video"}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="aspect-video max-h-full w-full max-w-5xl border-0"
          />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element -- the source comes from Firestore at runtime */
          <img
            src={full?.id === item.id ? full.src : item.url}
            alt={item.caption || "Kutumb City photo"}
            className="h-full w-full object-contain"
          />
        )}
        {count > 1 && (
          <button onClick={next} aria-label="Next" className={`${arrow} right-2 sm:right-4`}>
            <ChevronRight size={24} />
          </button>
        )}
      </div>
      {item.caption && (
        <p className="shrink-0 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 text-center text-sm text-white/90">
          {item.caption}
        </p>
      )}
    </div>
  );
}
