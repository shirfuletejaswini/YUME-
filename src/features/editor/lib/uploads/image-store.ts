"use client";

import { createStore, entries, get, set, type UseStore } from "idb-keyval";

/**
 * Uploaded images kept in this browser (IndexedDB). Phase 4 moves these to
 * cloud storage. Falls back to memory when IndexedDB is unavailable.
 */
export interface StoredImage {
  id: string;
  name: string;
  width: number;
  height: number;
  blob: Blob;
  createdAt: string;
}

export type StoredImageInfo = Omit<StoredImage, "blob"> & { url: string };

let store: UseStore | null = null;
const memory = new Map<string, StoredImage>();
const urls = new Map<string, string>();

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

function urlFor(image: StoredImage): string {
  let url = urls.get(image.id);
  if (!url) {
    url = URL.createObjectURL(image.blob);
    urls.set(image.id, url);
  }
  return url;
}

export async function saveImage(image: Omit<StoredImage, "id" | "createdAt">) {
  const record: StoredImage = {
    ...image,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const idb = getStore();
  if (idb) await set(record.id, record, idb);
  else memory.set(record.id, record);
  return { id: record.id, url: urlFor(record) };
}

async function load(id: string): Promise<StoredImage | null> {
  const idb = getStore();
  const value = idb ? await get(id, idb) : memory.get(id);
  return isStoredImage(value) ? value : null;
}

/** A URL for a stored image, or null when it is no longer in this browser. */
export async function getImageUrl(id: string): Promise<string | null> {
  const cached = urls.get(id);
  if (cached) return cached;
  try {
    const image = await load(id);
    return image ? urlFor(image) : null;
  } catch {
    return null;
  }
}

export async function getImageUrls(ids: readonly string[]): Promise<Map<string, string>> {
  const resolved = new Map<string, string>();
  await Promise.all(
    ids.map(async (id) => {
      const url = await getImageUrl(id);
      if (url) resolved.set(id, url);
    }),
  );
  return resolved;
}

/** All stored images, newest first. */
export async function listImages(): Promise<StoredImageInfo[]> {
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
      url: urlFor(image),
    }));
}

/** Shown in place of an image whose data is missing from this browser. */
export const MISSING_IMAGE_URL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">' +
    '<rect width="400" height="300" fill="#f1ece4"/>' +
    '<path d="M0 0L400 300M400 0L0 300" stroke="#d8cfc2" stroke-width="2"/>' +
    '<text x="200" y="156" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#7a7064">Image unavailable</text>' +
    "</svg>",
)}`;
