import { type FabricObject, Group, Pattern, type TMat2D } from "fabric";

import {
  getTextile,
  sanitizeTextileFill,
  type TextileFill,
} from "@/features/library/textiles";

/** Tiles are drawn at this multiple of their scene size so they stay sharp when zoomed. */
const TILE_RESOLUTION = 3;
const TILE_CACHE_LIMIT = 64;

const tileCache = new Map<string, HTMLCanvasElement>();

function getTile(fill: TextileFill): HTMLCanvasElement | null {
  const textile = getTextile(fill.id);
  if (!textile) return null;
  const key = `${fill.id}|${fill.base}|${fill.ink}`;
  const cached = tileCache.get(key);
  if (cached) {
    // Refresh its position so the least recently used tile is evicted first.
    tileCache.delete(key);
    tileCache.set(key, cached);
    return cached;
  }
  const size = textile.tile * TILE_RESOLUTION;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  textile.draw(ctx, size, { base: fill.base, ink: fill.ink });
  tileCache.set(key, canvas);
  if (tileCache.size > TILE_CACHE_LIMIT) {
    const oldest = tileCache.keys().next().value;
    if (oldest !== undefined) tileCache.delete(oldest);
  }
  return canvas;
}

/**
 * A pattern fill generated from a textile. It serializes as its base color:
 * the textile recipe is stored separately on the object (`textile`) and the
 * pattern is regenerated on load, so saved designs and undo snapshots never
 * carry image data.
 */
class TextilePattern extends Pattern {
  constructor(
    source: HTMLCanvasElement,
    patternTransform: TMat2D,
    private readonly fallbackColor: string,
  ) {
    super({ source, repeat: "repeat", patternTransform });
  }

  // Fabric serializes fills with `fill.toObject()`; returning the color keeps
  // the stored JSON small and readable by any consumer.
  override toObject(): Record<string, unknown> {
    return this.fallbackColor as unknown as Record<string, unknown>;
  }
}

function patternTransform({ scale, angle }: TextileFill): TMat2D {
  const radians = (angle * Math.PI) / 180;
  const factor = scale / TILE_RESOLUTION;
  const cos = Math.cos(radians) * factor;
  const sin = Math.sin(radians) * factor;
  return [cos, sin, -sin, cos, 0, 0];
}

/** Sets an object's fill to a textile, or back to a plain color. */
export function setTextileFill(object: FabricObject, fill: TextileFill): void {
  const tile = getTile(fill);
  if (!tile) return;
  object.textile = fill;
  object.set({ fill: new TextilePattern(tile, patternTransform(fill), fill.base) });
  object.dirty = true;
}

export function setColorFill(object: FabricObject, color: string | null): void {
  object.textile = undefined;
  object.set({ fill: color });
  object.dirty = true;
}

/** Rebuilds textile fills after loading or cloning (patterns are not stored). */
export function hydrateTextiles(object: FabricObject): void {
  if (object.textile !== undefined) {
    const fill = sanitizeTextileFill(object.textile);
    if (fill) setTextileFill(object, fill);
    else object.textile = undefined;
  }
  if (object instanceof Group) {
    object.getObjects().forEach(hydrateTextiles);
    object.dirty = true;
  }
}

export function getTextileFill(object: FabricObject): TextileFill | null {
  return object.textile ? sanitizeTextileFill(object.textile) : null;
}
