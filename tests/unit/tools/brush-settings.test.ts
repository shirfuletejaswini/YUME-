import { describe, expect, it } from "vitest";

import {
  BRUSH_SIZE_MAX,
  DEFAULT_BRUSH,
  DEFAULT_ERASER,
  DEFAULT_PEN,
  ERASER_SIZE_MIN,
  sanitizeBrush,
  sanitizeEraser,
  sanitizePen,
  stitchDashArray,
} from "@/features/editor/lib/tools/brush-settings";

describe("drawing tool settings", () => {
  it("clamps sizes and ignores invalid values", () => {
    expect(sanitizeBrush({ size: 999 }, DEFAULT_BRUSH).size).toBe(BRUSH_SIZE_MAX);
    expect(sanitizeBrush({ size: Number.NaN }, DEFAULT_BRUSH).size).toBe(
      DEFAULT_BRUSH.size,
    );
    expect(sanitizeBrush({ color: "nope" }, DEFAULT_BRUSH).color).toBe(
      DEFAULT_BRUSH.color,
    );
    expect(sanitizeBrush({ color: "#ABC" }, DEFAULT_BRUSH).color).toBe("#aabbcc");
    expect(
      sanitizeBrush({ style: "spray" as never }, { ...DEFAULT_BRUSH, style: "marker" })
        .style,
    ).toBe("marker");
    expect(sanitizeEraser({ size: 0 }, DEFAULT_ERASER).size).toBe(ERASER_SIZE_MIN);
  });

  it("lets the pen fill be removed or changed", () => {
    expect(sanitizePen({ fill: "#FF0000" }, DEFAULT_PEN).fill).toBe("#ff0000");
    expect(
      sanitizePen({ fill: null }, { ...DEFAULT_PEN, fill: "#ff0000" }).fill,
    ).toBeNull();
    expect(sanitizePen({}, { ...DEFAULT_PEN, fill: "#ff0000" }).fill).toBe("#ff0000");
  });

  it("scales stitch dashes with the line width", () => {
    expect(stitchDashArray(4)).toEqual([12, 10]);
    expect(stitchDashArray(0.2)).toEqual([2, 2]);
  });
});
