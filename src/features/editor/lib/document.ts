import { z } from "zod";

import { PALETTE_MAX_COLORS } from "@/features/palettes/palette";

/**
 * YUME design document format (see docs/PLAN.md §2, decision 1).
 *
 * A document wraps one Fabric.js canvas JSON per garment view. It is versioned
 * so stored designs can be migrated when the format changes.
 */
export const DOCUMENT_SCHEMA_VERSION = 1;

/** Default artboard: 4:5 portrait "paper", sized for garment flats. */
export const DEFAULT_ARTBOARD = { width: 1200, height: 1500 } as const;

export const viewIdSchema = z.enum(["front", "back"]);
export type ViewId = z.infer<typeof viewIdSchema>;

/** Serialized Fabric canvas (output of `canvas.toObject()`). */
const fabricCanvasJsonSchema = z
  .object({ objects: z.array(z.record(z.string(), z.unknown())) })
  .catchall(z.unknown());

export type FabricCanvasJson = z.infer<typeof fabricCanvasJsonSchema>;

const designViewSchema = z.object({
  id: viewIdSchema,
  name: z.string().min(1).max(60),
  canvas: fabricCanvasJsonSchema,
});

export type DesignView = z.infer<typeof designViewSchema>;

export const designDocumentSchema = z.object({
  schemaVersion: z.literal(DOCUMENT_SCHEMA_VERSION),
  artboard: z.object({
    width: z.number().int().min(100).max(10000),
    height: z.number().int().min(100).max(10000),
  }),
  views: z.array(designViewSchema).min(1),
  activeViewId: viewIdSchema,
  /** The design's own colors. Added after version 1 shipped, so it defaults to empty. */
  palette: z
    .array(z.string().regex(/^#[0-9a-f]{6}$/))
    .max(PALETTE_MAX_COLORS)
    .default([]),
});

export type DesignDocument = z.infer<typeof designDocumentSchema>;

export function createEmptyCanvasJson(): FabricCanvasJson {
  return { objects: [] };
}

export function createEmptyDocument(): DesignDocument {
  return {
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    artboard: { ...DEFAULT_ARTBOARD },
    views: [{ id: "front", name: "Front", canvas: createEmptyCanvasJson() }],
    activeViewId: "front",
    palette: [],
  };
}

export const VIEW_NAMES: Record<ViewId, string> = { front: "Front", back: "Back" };
export const VIEW_ORDER: readonly ViewId[] = ["front", "back"];

export function getActiveView(document: DesignDocument): DesignView {
  const view = document.views.find((v) => v.id === document.activeViewId);
  // The schema guarantees at least one view; fall back to the first.
  return view ?? document.views[0];
}

/** Returns a new document with its views (and active view) replaced. */
export function withViews(
  document: DesignDocument,
  views: DesignView[],
  activeViewId: ViewId,
): DesignDocument {
  return { ...document, views, activeViewId };
}
