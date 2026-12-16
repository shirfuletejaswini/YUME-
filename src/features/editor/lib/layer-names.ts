import { LAYER_NAME_MAX_LENGTH } from "../constants";

/**
 * Layer kinds and naming. Kept free of Fabric imports so it can be unit-tested
 * in Node and used anywhere in the UI.
 */

/** Elements the user can insert in Phase 1. */
export type InsertableKind = "rect" | "ellipse" | "triangle" | "line" | "text";

/** Every kind of object a layer can represent. */
export type LayerKind = InsertableKind | "group" | "image" | "path" | "other";

const KIND_LABELS: Record<LayerKind, string> = {
  rect: "Rectangle",
  ellipse: "Ellipse",
  triangle: "Triangle",
  line: "Line",
  text: "Text",
  group: "Group",
  image: "Image",
  path: "Drawing",
  other: "Element",
};

export function getKindLabel(kind: LayerKind): string {
  return KIND_LABELS[kind];
}

/** "Rectangle 3": the next free number for a kind among existing names. */
export function nextLayerName(kind: LayerKind, existingNames: Iterable<string>): string {
  const label = KIND_LABELS[kind];
  const pattern = new RegExp(`^${label} (\\d+)$`);
  let max = 0;
  for (const name of existingNames) {
    const match = pattern.exec(name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${label} ${max + 1}`;
}

export function sanitizeLayerName(name: string): string | null {
  const trimmed = name.replace(/\s+/g, " ").trim().slice(0, LAYER_NAME_MAX_LENGTH);
  return trimmed.length > 0 ? trimmed : null;
}
