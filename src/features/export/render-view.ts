import { StaticCanvas } from "fabric";

import type { FabricCanvasJson } from "@/features/editor/lib/document";
import { preloadFonts } from "@/features/editor/lib/fabric/fonts";
import { configureFabric } from "@/features/editor/lib/fabric/setup";
import { hydrateTextiles } from "@/features/editor/lib/fabric/textiles";
import type { Size } from "@/features/editor/lib/fabric/viewport";
import {
  collectImageIds,
  resolveImageRefs,
} from "@/features/editor/lib/uploads/image-refs";
import { MISSING_IMAGE_URL } from "@/features/editor/lib/uploads/image-store";

/** Resolves stored image ids to URLs the canvas can draw. */
export type ImageUrlResolver = (ids: readonly string[]) => Promise<Map<string, string>>;

export interface RenderOptions {
  artboard: Size;
  /** Output pixels per artboard pixel. */
  scale: number;
  /** A CSS color, or null for a transparent background. */
  background: string | null;
  getImageUrls: ImageUrlResolver;
}

/**
 * Draws one view of a design onto a new, detached canvas element: the
 * artboard only, without the editor's paper shadow, guides or selection.
 * Used for PNG export, the spec sheet and shared pages.
 */
export async function renderView(
  json: FabricCanvasJson,
  { artboard, scale, background, getImageUrls }: RenderOptions,
): Promise<HTMLCanvasElement> {
  configureFabric();
  await preloadFonts();
  const urls = await getImageUrls(collectImageIds(json));

  const canvas = new StaticCanvas(undefined, {
    width: artboard.width,
    height: artboard.height,
    enableRetinaScaling: false,
    renderOnAddRemove: false,
  });
  try {
    await canvas.loadFromJSON(resolveImageRefs(json, urls, MISSING_IMAGE_URL));
    canvas.getObjects().forEach(hydrateTextiles);
    canvas.backgroundColor = background ?? "";
    return canvas.toCanvasElement(scale);
  } finally {
    void canvas.dispose();
  }
}

/** Places canvases side by side with a gap, on one background. */
export function joinSideBySide(
  parts: HTMLCanvasElement[],
  gap: number,
  background: string | null,
): HTMLCanvasElement {
  const width =
    parts.reduce((sum, part) => sum + part.width, 0) + gap * (parts.length - 1);
  const height = Math.max(...parts.map((part) => part.height));
  const joined = document.createElement("canvas");
  joined.width = width;
  joined.height = height;
  const ctx = joined.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  let x = 0;
  parts.forEach((part) => {
    ctx.drawImage(part, x, 0);
    x += part.width + gap;
  });
  return joined;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = "image/png",
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      // Browsers return null when the image is larger than they can encode.
      if (blob) resolve(blob);
      else reject(new ExportTooLargeError());
    }, type);
  });
}

export class ExportTooLargeError extends Error {
  constructor() {
    super("The image is too large for this browser");
    this.name = "ExportTooLargeError";
  }
}

/** Saves a blob as a file through a temporary download link. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before releasing it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
