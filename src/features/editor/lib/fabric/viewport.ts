/** Pure viewport math (no Fabric dependency) so it can be unit-tested. */

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;
export const ZOOM_PRESETS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8] as const;

export type Size = { width: number; height: number };

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/**
 * Next preset zoom level above or below the current zoom. Presets within 5% of
 * the current zoom are skipped, so a step is always a visible change (e.g. from
 * a fitted 49.7% the next step in is 75%, not 50%).
 */
export function stepZoom(current: number, direction: "in" | "out"): number {
  const minRatio = 1.05;
  if (direction === "in") {
    return ZOOM_PRESETS.find((z) => z >= current * minRatio) ?? MAX_ZOOM;
  }
  return [...ZOOM_PRESETS].reverse().find((z) => z <= current / minRatio) ?? MIN_ZOOM;
}

/**
 * Viewport transform that fits the artboard inside the viewport with padding,
 * centered. Returns Fabric's [a, b, c, d, e, f] matrix.
 */
export function fitArtboardTransform(
  viewport: Size,
  artboard: Size,
  padding = 48,
): [number, number, number, number, number, number] {
  const availableWidth = Math.max(1, viewport.width - padding * 2);
  const availableHeight = Math.max(1, viewport.height - padding * 2);
  const zoom = clampZoom(
    Math.min(availableWidth / artboard.width, availableHeight / artboard.height),
  );
  const x = (viewport.width - artboard.width * zoom) / 2;
  const y = (viewport.height - artboard.height * zoom) / 2;
  return [zoom, 0, 0, zoom, x, y];
}

/** Normalizes wheel deltas (pixels, lines or pages) to pixels. */
export function wheelDeltaToPixels(delta: number, deltaMode: number, pageSize: number) {
  if (deltaMode === 1) return delta * 16;
  if (deltaMode === 2) return delta * pageSize;
  return delta;
}
