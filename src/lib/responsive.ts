/** Phone layout applies below Tailwind's `sm` breakpoint. Keep this in step with the `sm:` classes. */
export function isPhone(): boolean {
  return typeof window !== "undefined" && window.innerWidth < 640;
}

const NO_PADDING = { top: 0, bottom: 0, left: 0, right: 0 };

/** Desktop home view: lifts the site so the main gate clears the bottom, and centres it across the screen. */
const HOME_BOTTOM_SHARE = 0.38;
const HOME_RIGHT_SHARE = 0.03;
/** Window height the desktop home zoom was set on. Shorter windows zoom out to keep the gate in view. */
const HOME_DESKTOP_HEIGHT = 714;

/** Centres the site in the space left by the controls. MapLibre keeps padding until it is replaced. */
export function homePadding() {
  return isPhone()
    ? { top: 60, bottom: 190, left: 0, right: 56 }
    : {
        ...NO_PADDING,
        bottom: Math.round(window.innerHeight * HOME_BOTTOM_SHARE),
        right: Math.round(window.innerWidth * HOME_RIGHT_SHARE),
      };
}

/** Zoom that fits the whole site, gate included, on the current screen. */
export function homeZoom(desktopZoom: number) {
  if (!isPhone()) return desktopZoom + Math.log2(Math.min(1, window.innerHeight / HOME_DESKTOP_HEIGHT));
  // 17.05 fits a 390 x 844 phone; smaller screens zoom out in proportion to the space left by the controls.
  const fit = Math.min(window.innerWidth / 390, (window.innerHeight - 250) / 594);
  return Math.max(16.3, Math.min(17.05, 17.05 + Math.log2(fit)));
}

/**
 * Zoom that fills the screen with the commercial blocks. Set on a 1910 x 894 window and a 390 x 844
 * phone (less the space its controls take); other sizes zoom in proportion.
 */
export function commercialZoom() {
  const { innerWidth: w, innerHeight: h } = window;
  return isPhone()
    ? 18.9 + Math.log2(Math.min((w - 56) / 334, (h - 250) / 594))
    : 19.92 + Math.log2(Math.min(w / 1910, h / 894));
}

/** Keeps a selected plot clear of its card: a bottom sheet on phones, a left panel on larger screens. */
export function plotPadding() {
  return isPhone()
    ? { top: 60, bottom: Math.round(window.innerHeight * 0.55), left: 0, right: 0 }
    : { ...NO_PADDING, left: 340 };
}

/** Leaves room for the plot card, the route banner and the map controls. */
export function routeFitPadding() {
  return isPhone()
    ? { top: 90, bottom: 200, left: 30, right: 60 }
    : { top: 110, bottom: 170, left: 360, right: 90 };
}
