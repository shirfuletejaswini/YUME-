import { LAYER_NAME_MAX_LENGTH } from "../constants";

/**
 * Layer kinds and naming. Kept free of Fabric imports so it can be unit-tested
 * in Node and used anywhere in the UI.
 */

/** Elements the user can insert in Phase 1. */
export type InsertableKind = "rect" | "ellipse" | "triangle" | "line" | "text";

/** Every kind of object a layer can represent. */
export type LayerKind =
  InsertableKind | "garment" | "part" | "group" | "image" | "drawing" | "path" | "other";

const KIND_LABELS: Record<LayerKind, string> = {
  rect: "Rectangle",
  ellipse: "Ellipse",
  triangle: "Triangle",
  line: "Line",
  text: "Text",
  garment: "Garment",
  part: "Part",
  group: "Group",
  image: "Image",
  drawing: "Sketch",
  path: "Path",
  other: "Element",
};

export function getKindLabel(kind: LayerKind): string {
  return KIND_LABELS[kind];
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "Rectangle 3": the next free number for a label among existing names. */
export function nextNumberedName(label: string, existingNames: Iterable<string>): string {
  const pattern = new RegExp(`^${escapeRegExp(label)} (\\d+)$`);
  let max = 0;
  for (const name of existingNames) {
    const match = pattern.exec(name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${label} ${max + 1}`;
}

/** The next free name for a kind of layer, e.g. "Rectangle 3". */
export function nextLayerName(kind: LayerKind, existingNames: Iterable<string>): string {
  return nextNumberedName(KIND_LABELS[kind], existingNames);
}

export function sanitizeLayerName(name: string): string | null {
  const trimmed = name.replace(/\s+/g, " ").trim().slice(0, LAYER_NAME_MAX_LENGTH);
  return trimmed.length > 0 ? trimmed : null;
}
