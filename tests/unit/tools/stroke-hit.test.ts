import { describe, expect, it } from "vitest";

import {
  distanceToSegment,
  flattenPath,
  interpolate,
  isNearPolylines,
} from "@/features/editor/lib/tools/stroke-hit";

describe("eraser hit testing", () => {
  it("measures distance to a segment", () => {
    expect(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
    expect(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
    expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5);
  });

  it("flattens Fabric path commands, curves included", () => {
    const lines = flattenPath([
      ["M", 0, 0],
      ["Q", 50, 100, 100, 0],
      ["L", 100, 50],
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0][0]).toEqual({ x: 0, y: 0 });
    expect(lines[0].at(-1)).toEqual({ x: 100, y: 50 });
    // The curve's middle sits at y = 50 for this control point.
    expect(isNearPolylines({ x: 50, y: 50 }, lines, 1)).toBe(true);
    expect(isNearPolylines({ x: 50, y: 0 }, lines, 10)).toBe(false);
  });

  it("splits sub-paths and closes them", () => {
    const lines = flattenPath([
      ["M", 0, 0],
      ["L", 10, 0],
      ["Z"],
      ["M", 50, 50],
      ["L", 60, 50],
    ]);
    expect(lines).toHaveLength(2);
    expect(lines[0].at(-1)).toEqual({ x: 0, y: 0 });
  });

  it("fills in points along fast drags", () => {
    const points = interpolate({ x: 0, y: 0 }, { x: 10, y: 0 }, 2.5);
    expect(points).toHaveLength(5);
    expect(points.at(-1)).toEqual({ x: 10, y: 0 });
  });
});
