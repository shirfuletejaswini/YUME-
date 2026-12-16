/**
 * Editor constants. Canvas drawing can't read CSS variables, so the few brand
 * colors the canvas needs are mirrored here from src/app/globals.css.
 */
export const CANVAS_COLORS = {
  plum: "#5b2a4a",
  selectionFill: "rgba(91, 42, 74, 0.06)",
  artboard: "#ffffff",
  artboardShadow: "rgba(28, 26, 23, 0.14)",
  artboardBorder: "rgba(28, 26, 23, 0.08)",
  ink: "#1c1a17",
} as const;

export const ELEMENT_DEFAULTS = {
  fill: "#e8dccf",
  stroke: CANVAS_COLORS.ink,
  strokeWidth: 2,
  textColor: CANVAS_COLORS.ink,
  fontSize: 40,
  fontFamily: "Inter",
} as const;

/** Fonts available for text. Each must be loaded by the app (see layout.tsx). */
export const FONT_OPTIONS = [
  { label: "Inter", value: "Inter" },
  { label: "Fraunces", value: "Fraunces" },
] as const;

export const FONT_WEIGHT_OPTIONS = [
  { label: "Regular", value: 400 },
  { label: "Medium", value: 500 },
  { label: "Semibold", value: 600 },
  { label: "Bold", value: 700 },
] as const;

export const HISTORY_LIMIT = 100;
export const AUTOSAVE_DELAY_MS = 800;
/** Debounce for continuous inputs (color drags, typing numbers, nudges). */
export const COMMIT_DELAY_MS = 350;
export const NUDGE_SMALL = 1;
export const NUDGE_LARGE = 10;
export const PASTE_OFFSET = 24;
export const LAYER_NAME_MAX_LENGTH = 60;
/** How close (in screen pixels) a dragged part must be to an anchor to snap. */
export const SNAP_DISTANCE_PX = 28;
