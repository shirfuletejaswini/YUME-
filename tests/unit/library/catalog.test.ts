import { describe, expect, it } from "vitest";

import {
  GARMENT_CATEGORIES,
  getDrawing,
  getDrawingBounds,
  LIBRARY,
  PART_CATEGORIES,
} from "@/features/library/catalog";
import { GARMENTS } from "@/features/library/garments";
import { PARTS } from "@/features/library/parts";
import type { LibraryAsset } from "@/features/library/types";

const views = (asset: LibraryAsset) =>
  asset.type === "garment" ? (["front", "back"] as const) : (["front"] as const);

describe("garment library", () => {
  it("has the agreed large set", () => {
    expect(GARMENTS.length).toBeGreaterThanOrEqual(10);
    expect(PARTS.length).toBeGreaterThanOrEqual(30);
  });

  it("uses unique ids", () => {
    const ids = LIBRARY.map((asset) => asset.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("puts every asset in a known category", () => {
    const garmentCategories = new Set(GARMENT_CATEGORIES.map((c) => c.id));
    const partCategories = new Set(PART_CATEGORIES.map((c) => c.id));
    GARMENTS.forEach((garment) => expect(garmentCategories).toContain(garment.category));
    PARTS.forEach((part) => expect(partCategories).toContain(part.category));
  });

  it.each(LIBRARY.map((asset) => [asset.id, asset] as const))(
    "%s has valid regions and finite geometry",
    (_, asset) => {
      const regionIds = new Set(asset.regions.map((region) => region.id));
      expect(regionIds.size).toBe(asset.regions.length);
      const used = new Set<string>();
      views(asset).forEach((view) => {
        const drawing = getDrawing(asset, view);
        expect(drawing.pieces.length).toBeGreaterThan(0);
        drawing.pieces.forEach((piece) => {
          if (piece.kind === "fill") {
            expect(regionIds, `${asset.id}/${view}`).toContain(piece.region);
            used.add(piece.region);
          }
          expect(piece.path[0]?.op).toBe("M");
        });
        const bounds = getDrawingBounds(drawing);
        Object.values(bounds).forEach((value) =>
          expect(Number.isFinite(value)).toBe(true),
        );
      });
      // Every region listed in the color editor is drawn somewhere.
      regionIds.forEach((id) => expect(used, asset.id).toContain(id));
    },
  );

  it("gives every part with an attach point somewhere to snap", () => {
    const anchorTypes = new Set(
      LIBRARY.flatMap((asset) =>
        views(asset).flatMap((view) =>
          getDrawing(asset, view).anchors.map((a) => a.type),
        ),
      ),
    );
    LIBRARY.filter((asset) => asset.attach).forEach((asset) =>
      expect(anchorTypes, asset.id).toContain(asset.attach?.type),
    );
  });

  it("only pairs parts that are drawn for one side", () => {
    PARTS.filter((part) => part.paired).forEach((part) =>
      expect(part.attach, part.id).toBeDefined(),
    );
  });
});
