import { describe, expect, it } from "vitest";

import { nextLayerName, sanitizeLayerName } from "@/features/editor/lib/layer-names";

describe("nextLayerName", () => {
  it("numbers from 1", () => {
    expect(nextLayerName("rect", [])).toBe("Rectangle 1");
  });

  it("continues after the highest existing number, ignoring renamed layers", () => {
    expect(
      nextLayerName("rect", ["Rectangle 1", "Rectangle 7", "Sleeve", "Ellipse 9"]),
    ).toBe("Rectangle 8");
  });
});

describe("sanitizeLayerName", () => {
  it("collapses whitespace and trims", () => {
    expect(sanitizeLayerName("  Front   bodice ")).toBe("Front bodice");
  });

  it("rejects empty names", () => {
    expect(sanitizeLayerName("   ")).toBeNull();
  });

  it("caps the length", () => {
    expect(sanitizeLayerName("x".repeat(200))).toHaveLength(60);
  });
});
