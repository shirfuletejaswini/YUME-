import { describe, expect, it } from "vitest";

import {
  findNearest,
  normalizeHalfTurn,
  transformedAngle,
  transformPoint,
  widthRatio,
} from "@/features/editor/lib/snapping";

describe("snapping math", () => {
  it("transforms points with an affine matrix", () => {
    expect(transformPoint({ x: 1, y: 2 }, [2, 0, 0, 3, 10, 20])).toEqual({
      x: 12,
      y: 26,
    });
  });

  it("follows rotation and mirroring for angles", () => {
    expect(transformedAngle(0, [0, 1, -1, 0, 0, 0])).toBeCloseTo(90);
    expect(transformedAngle(20, [-1, 0, 0, 1, 0, 0])).toBeCloseTo(160);
  });

  it("keeps bands the right way up", () => {
    expect(normalizeHalfTurn(160)).toBe(-20);
    expect(normalizeHalfTurn(-160)).toBe(20);
    expect(normalizeHalfTurn(90)).toBe(90);
    expect(normalizeHalfTurn(-90)).toBe(90);
    expect(normalizeHalfTurn(180)).toBe(0);
  });

  it("finds the nearest anchor within range", () => {
    const anchors = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 100, y: 0 },
    ];
    expect(findNearest({ x: 8, y: 0 }, anchors, 20)).toBe(1);
    expect(findNearest({ x: 60, y: 0 }, anchors, 20)).toBe(-1);
  });

  it("stretches bands to the edge width", () => {
    expect(widthRatio(300, 150)).toBe(2);
    expect(widthRatio(undefined, 150)).toBe(1);
    expect(widthRatio(300, 0)).toBe(1);
  });
});
