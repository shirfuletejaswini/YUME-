import { describe, expect, it } from "vitest";

import {
  buildPenPathData,
  constrainAngle,
  dragHandles,
  mirrorHandle,
} from "@/features/editor/lib/tools/pen-path";

describe("pen path", () => {
  it("needs at least two points", () => {
    expect(buildPenPathData([], false)).toBeNull();
    expect(buildPenPathData([{ x: 0, y: 0 }], false)).toBeNull();
  });

  it("joins corner points with straight lines", () => {
    const nodes = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ];
    expect(buildPenPathData(nodes, false)).toBe("M 0 0 L 10 0 L 10 10");
    expect(buildPenPathData(nodes, true)).toBe("M 0 0 L 10 0 L 10 10 L 0 0 Z");
  });

  it("uses curves where a point has handles", () => {
    const curved = dragHandles({ x: 10, y: 0 }, { x: 15, y: 5 }, 1);
    expect(curved.handleIn).toEqual({ x: 5, y: -5 });
    expect(buildPenPathData([{ x: 0, y: 0 }, curved], false)).toBe(
      "M 0 0 C 0 0 5 -5 10 0",
    );
  });

  it("treats tiny drags as corners", () => {
    expect(dragHandles({ x: 0, y: 0 }, { x: 0.5, y: 0 }, 2)).toEqual({ x: 0, y: 0 });
  });

  it("mirrors handles and constrains angles", () => {
    expect(mirrorHandle({ x: 5, y: 5 }, { x: 8, y: 1 })).toEqual({ x: 2, y: 9 });
    const snapped = constrainAngle({ x: 0, y: 0 }, { x: 10, y: 1 });
    expect(snapped.x).toBeCloseTo(Math.hypot(10, 1));
    expect(snapped.y).toBeCloseTo(0);
    const diagonal = constrainAngle({ x: 0, y: 0 }, { x: 10, y: 9 });
    expect(diagonal.x).toBeCloseTo(diagonal.y);
  });
});
