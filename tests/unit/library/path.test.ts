import { describe, expect, it } from "vitest";

import {
  mirrorPath,
  pathBounds,
  pen,
  reversePath,
  symmetric,
  toSvgPath,
} from "@/features/library/geometry/path";

describe("path geometry", () => {
  it("builds and serializes paths", () => {
    const path = pen(0, 0)
      .line(10, 0)
      .quad(20, 0, 20, 10)
      .curve(20, 20, 10, 30, 0, 30)
      .close();
    expect(toSvgPath(path)).toBe("M 0 0 L 10 0 Q 20 0 20 10 C 20 20 10 30 0 30 Z");
  });

  it("mirrors across the center line", () => {
    const mirrored = mirrorPath(pen(-10, 5).line(-20, 15).end());
    expect(toSvgPath(mirrored)).toBe("M 10 5 L 20 15");
  });

  it("reverses an open path without changing its shape", () => {
    const path = pen(0, 0).line(10, 0).curve(15, 0, 20, 5, 20, 10).end();
    expect(toSvgPath(reversePath(path))).toBe("M 20 10 C 20 5 15 0 10 0 L 0 0");
    expect(() => reversePath(pen(0, 0).line(1, 1).close())).toThrow();
  });

  it("closes a symmetric outline from its left half", () => {
    const outline = symmetric(pen(0, 0).line(-10, 0).line(-10, 20).line(0, 20).end());
    expect(toSvgPath(outline)).toBe(
      "M 0 0 L -10 0 L -10 20 L 0 20 L 10 20 L 10 0 L 0 0 Z",
    );
    expect(pathBounds([outline])).toEqual({ minX: -10, minY: 0, maxX: 10, maxY: 20 });
  });
});
