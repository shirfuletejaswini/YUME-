"use client";

import { createStore, entries, get, set, type UseStore } from "idb-keyval";

import { sniffImageType } from "./validate";

/**
 * Where uploaded images live. Guests keep them in this browser (IndexedDB);
 * signed-in users keep them in their account (see `cloud-images.ts`). Designs
 * only store an image's id, so the library resolves ids to displayable URLs.
 */
export interface ImageLibrary {
  save(image: NewImage): Promise<{ id: string; url: string }>;
  /** A URL for an image, or null when it can't be found. */
  getUrl(id: string): Promise<string | null>;
  getUrls(ids: readonly string[]): Promise<Map<string, string>>;
  /** All images, newest first. */
  list(): Promise<StoredImageInfo[]>;
}

export interface NewImage {
  name: string;
  width: number;
  height: number;
  blob: Blob;
  mimeType: string;
}

export interface StoredImage extends NewImage {
  id: string;
  createdAt: string;
}

export type StoredImageInfo = Pick<
  StoredImage,
  "id" | "name" | "width" | "height" | "createdAt"
> & { url: string };

/** Shown in place of an image whose data can't be found. */
export const MISSING_IMAGE_URL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">' +
    '<rect width="400" height="300" fill="#f1ece4"/>' +
    '<path d="M0 0L400 300M400 0L0 300" stroke="#d8cfc2" stroke-width="2"/>' +
    '<text x="200" y="156" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#7a7064">Image unavailable</text>' +
    "</svg>",
)}`;

/** Resolves many ids with `getUrl`, leaving out the ones that can't be found. */
export async function resolveUrls(
  ids: readonly string[],
  getUrl: (id: string) => Promise<string | null>,
): Promise<Map<string, string>> {
  const resolved = new Map<string, string>();
  await Promise.all(
    ids.map(async (id) => {
      const url = await getUrl(id);
      if (url) resolved.set(id, url);
    }),
  );
  return resolved;
}

/**
 * Object URLs for blobs, created once per image id. They are kept for the life
 * of the tab because the canvas and undo history may show an image again.
 */
export function createBlobUrlCache() {
  const urls = new Map<string, string>();
  return {
    get: (id: string) => urls.get(id) ?? null,
    for(id: string, blob: Blob): string {
      let url = urls.get(id);
      if (!url) {
        url = URL.createObjectURL(blob);
        urls.set(id, url);
      }
      return url;
    },
  };
}

// --- Images kept in this browser ------------------------------------------

let store: UseStore | null = null;
const memory = new Map<string, StoredImage>();
const localUrls = createBlobUrlCache();

function getStore(): UseStore | null {
  if (typeof indexedDB === "undefined") return null;
  store ??= createStore("yume-images", "images");
  return store;
}

function isStoredImage(value: unknown): value is StoredImage {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<StoredImage>;
  return typeof record.id === "string" && record.blob instanceof Blob;
}

/**
 * A stored image from this browser, or null. Images saved before the type was
 * recorded get it from their bytes.
 */
export async function getLocalImage(id: string): Promise<StoredImage | null> {
  const idb = getStore();
  const value: unknown = idb ? await get(id, idb) : memory.get(id);
  if (!isStoredImage(value)) return null;
  if (value.mimeType) return value;
  const head = new Uint8Array(await value.blob.slice(0, 16).arrayBuffer());
  return { ...value, mimeType: sniffImageType(head) ?? "image/png" };
}

export const localImageLibrary: ImageLibrary = {
  async save(image) {
    const record: StoredImage = {
      ...image,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    const idb = getStore();
    if (idb) await set(record.id, record, idb);
    else memory.set(record.id, record);
    return { id: record.id, url: localUrls.for(record.id, record.blob) };
  },

  async getUrl(id) {
    const cached = localUrls.get(id);
    if (cached) return cached;
    try {
      const image = await getLocalImage(id);
      return image ? localUrls.for(image.id, image.blob) : null;
    } catch {
      return null;
    }
  },

  getUrls(ids) {
    return resolveUrls(ids, (id) => localImageLibrary.getUrl(id));
  },

  async list() {
    const idb = getStore();
    const values = idb
      ? (await entries(idb)).map(([, value]) => value)
      : [...memory.values()];
    return values
      .filter(isStoredImage)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((image) => ({
        id: image.id,
        name: image.name,
        width: image.width,
        height: image.height,
        createdAt: image.createdAt,
        url: localUrls.for(image.id, image.blob),
      }));
  },
};
