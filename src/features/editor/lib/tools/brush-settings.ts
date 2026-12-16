/**
 * Settings for the drawing tools. Pure (no Fabric), so the UI and tests can
 * use them directly.
 */
import { normalizeHex } from "@/features/palettes/palette";

export type BrushStyle = "pencil" | "marker" | "stitch";

export interface BrushSettings {
  style: BrushStyle;
  color: string;
  /** Stroke width in artboard pixels. */
  size: number;
}

export interface PenSettings {
  stroke: string;
  strokeWidth: number;
  /** Fill for closed paths; null for none. */
  fill: string | null;
}

export interface EraserSettings {
  /** Eraser diameter in screen pixels. */
  size: number;
}

export const BRUSH_SIZE_MIN = 1;
export const BRUSH_SIZE_MAX = 80;
export const ERASER_SIZE_MIN = 4;
export const ERASER_SIZE_MAX = 120;
export const PEN_WIDTH_MAX = 40;

export const BRUSH_STYLES: Array<{ id: BrushStyle; label: string; defaultSize: number }> =
  [
    { id: "pencil", label: "Pencil", defaultSize: 3 },
    { id: "marker", label: "Marker", defaultSize: 18 },
    { id: "stitch", label: "Stitch line", defaultSize: 2.5 },
  ];

/** Markers are see-through so shading can be layered. */
export const MARKER_OPACITY = 0.5;

export const DEFAULT_BRUSH: BrushSettings = {
  style: "pencil",
  color: "#1c1a17",
  size: 3,
};
export const DEFAULT_PEN: PenSettings = {
  stroke: "#1c1a17",
  strokeWidth: 2.5,
  fill: null,
};
export const DEFAULT_ERASER: EraserSettings = { size: 24 };

const clamp = (value: number, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

/** Dash pattern for stitch lines, scaled with the line width. */
export function stitchDashArray(width: number): [number, number] {
  return [Math.max(2, width * 3), Math.max(2, width * 2.5)];
}

export function sanitizeBrush(update: Partial<BrushSettings>, current: BrushSettings) {
  const style = BRUSH_STYLES.some((item) => item.id === update.style)
    ? (update.style as BrushStyle)
    : current.style;
  return {
    style,
    color: normalizeHex(update.color ?? "") ?? current.color,
    size: clamp(
      update.size ?? current.size,
      BRUSH_SIZE_MIN,
      BRUSH_SIZE_MAX,
      current.size,
    ),
  } satisfies BrushSettings;
}

export function sanitizePen(update: Partial<PenSettings>, current: PenSettings) {
  return {
    stroke: normalizeHex(update.stroke ?? "") ?? current.stroke,
    strokeWidth: clamp(
      update.strokeWidth ?? current.strokeWidth,
      0.5,
      PEN_WIDTH_MAX,
      current.strokeWidth,
    ),
    fill:
      update.fill === undefined
        ? current.fill
        : update.fill === null
          ? null
          : (normalizeHex(update.fill) ?? current.fill),
  } satisfies PenSettings;
}

export function sanitizeEraser(update: Partial<EraserSettings>, current: EraserSettings) {
  return {
    size: clamp(
      update.size ?? current.size,
      ERASER_SIZE_MIN,
      ERASER_SIZE_MAX,
      current.size,
    ),
  } satisfies EraserSettings;
}
