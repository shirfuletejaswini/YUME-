/**
 * Upload validation (docs/PLAN.md §2, decision 7: type and size checked, SVGs
 * sanitized). Pure, so it can be unit-tested.
 */
import { LAYER_NAME_MAX_LENGTH } from "../../constants";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
/** Most files accepted in one upload or drop. */
export const MAX_FILES_PER_UPLOAD = 10;
/** Longest side of stored raster images; larger photos are scaled down. */
export const MAX_IMAGE_DIMENSION = 2000;

export type UploadKind = "raster" | "svg";

/** A problem with an upload, worded for the user. */
export class UploadError extends Error {}

const MIME_KINDS: Record<string, UploadKind> = {
  "image/png": "raster",
  "image/jpeg": "raster",
  "image/webp": "raster",
  "image/svg+xml": "svg",
};

const EXTENSION_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

/** Value for a file input's `accept` attribute. */
export const UPLOAD_ACCEPT = [...Object.keys(MIME_KINDS), ".svg"].join(",");

export type UploadCheck =
  { ok: true; kind: UploadKind; mimeType: string } | { ok: false; error: string };

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Checks a file's type and size before it is read. */
export function checkUpload(file: {
  name: string;
  type: string;
  size: number;
}): UploadCheck {
  const label = file.name || "This file";
  // Some systems report no type (or a generic one); fall back to the extension.
  const declared = file.type && file.type !== "application/octet-stream" ? file.type : "";
  const mimeType = declared || EXTENSION_TYPES[extensionOf(file.name)] || "";
  const kind = MIME_KINDS[mimeType];
  if (!kind) {
    return {
      ok: false,
      error: `${label} isn't a supported image. Use PNG, JPG, WebP or SVG.`,
    };
  }
  if (file.size === 0) return { ok: false, error: `${label} is empty.` };
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: `${label} is larger than 10 MB.` };
  }
  return { ok: true, kind, mimeType };
}

/** A layer name from a file name: "Moodboard final.jpg" → "Moodboard final". */
export function layerNameFromFile(fileName: string, fallback = "Image"): string {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ");
  const clean = base.replace(/\s+/g, " ").trim().slice(0, LAYER_NAME_MAX_LENGTH);
  return clean || fallback;
}

/** Scale factor that brings the longest side down to `max` (never up). */
export function downscaleFactor(
  width: number,
  height: number,
  max = MAX_IMAGE_DIMENSION,
) {
  const longest = Math.max(width, height);
  return longest > max ? max / longest : 1;
}

/** Raster types the account image library accepts. */
export const RASTER_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

/** Detects PNG, JPEG or WebP from a file's first bytes, or null. */
export function sniffImageType(bytes: Uint8Array): string | null {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);
  if (startsWith([0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp";
  }
  return null;
}
