"use client";

import DOMPurify from "dompurify";

import { downscaleFactor, UploadError } from "./validate";

const ENCODE_QUALITY = 0.9;
/** Images under this size that need no downscaling are kept byte-for-byte. */
const KEEP_ORIGINAL_BYTES = 4 * 1024 * 1024;

/**
 * Decodes a PNG/JPG/WebP (which also proves it really is an image) and scales
 * it down if it is larger than needed for the artboard.
 */
export async function prepareRasterImage(
  file: File,
  mimeType: string,
): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new UploadError(`${file.name} couldn't be read. It may be damaged.`);
  }
  try {
    const scale = downscaleFactor(bitmap.width, bitmap.height);
    if (scale === 1 && file.size <= KEEP_ORIGINAL_BYTES) {
      return { blob: file, width: bitmap.width, height: bitmap.height };
    }
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new UploadError(`${file.name} couldn't be processed.`);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mimeType, ENCODE_QUALITY),
    );
    if (!blob) throw new UploadError(`${file.name} couldn't be processed.`);
    return { blob, width, height };
  } finally {
    bitmap.close();
  }
}

/**
 * Strips scripts, event handlers, external references and embedded content
 * from SVG markup, leaving only drawing elements.
 */
export function sanitizeSvg(markup: string): string {
  const dropExternalLinks = (
    _node: Element,
    data: { attrName: string; attrValue: string; keepAttr: boolean },
  ) => {
    const name = data.attrName.toLowerCase();
    if (
      (name === "href" || name === "xlink:href") &&
      !data.attrValue.trim().startsWith("#")
    ) {
      data.keepAttr = false;
    }
  };
  DOMPurify.addHook("uponSanitizeAttribute", dropExternalLinks);
  try {
    const clean = DOMPurify.sanitize(markup, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ["image", "foreignObject", "a", "script", "iframe", "audio", "video"],
    });
    if (!/<svg[\s>]/i.test(clean)) throw new UploadError("This SVG couldn't be read.");
    return clean;
  } finally {
    DOMPurify.removeHook("uponSanitizeAttribute");
  }
}
