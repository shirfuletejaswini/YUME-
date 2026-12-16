import { GARMENTS } from "./garments";
import { type Box, pathBounds } from "./geometry/path";
import { PARTS } from "./parts";
import type { Drawing, GarmentCategory, LibraryAsset, PartCategory } from "./types";

export type LibraryView = "front" | "back";

export const GARMENT_CATEGORIES: Array<{ id: GarmentCategory; label: string }> = [
  { id: "tops", label: "Tops" },
  { id: "outerwear", label: "Outerwear" },
  { id: "dresses", label: "Dresses" },
  { id: "skirts", label: "Skirts" },
  { id: "bottoms", label: "Trousers & shorts" },
];

export const PART_CATEGORIES: Array<{ id: PartCategory; label: string; hint: string }> = [
  { id: "bodices", label: "Bodices", hint: "Start a garment from a body" },
  { id: "sleeves", label: "Sleeves", hint: "Snap onto armholes, added in pairs" },
  { id: "collars", label: "Collars & necklines", hint: "Snap onto necklines" },
  { id: "cuffs", label: "Cuffs", hint: "Snap onto long sleeve hems" },
  { id: "pockets", label: "Pockets", hint: "Snap onto pocket positions" },
  { id: "closures", label: "Closures", hint: "Plackets and zips snap to center front" },
  { id: "waist", label: "Waist", hint: "Stretch to fit the waist they snap onto" },
  { id: "trims", label: "Hems & trims", hint: "Stretch to fit the hem they snap onto" },
];

export const LIBRARY: LibraryAsset[] = [...GARMENTS, ...PARTS];

const byId = new Map(LIBRARY.map((asset) => [asset.id, asset]));

export function getLibraryAsset(id: string): LibraryAsset | undefined {
  return byId.get(id);
}

/** The drawing for a view. Parts look the same from the front and back. */
export function getDrawing(asset: LibraryAsset, view: LibraryView): Drawing {
  return asset.type === "garment" ? asset[view] : asset.drawing;
}

/** Bounds of a drawing, for thumbnails. */
export function getDrawingBounds(assetDrawing: Drawing): Box {
  return pathBounds(assetDrawing.pieces.map((piece) => piece.path));
}

export function getGarmentsByCategory(category: GarmentCategory) {
  return GARMENTS.filter((garment) => garment.category === category);
}

export function getPartsByCategory(category: PartCategory) {
  return PARTS.filter((part) => part.category === category);
}
