import { describe, expect, it } from "vitest";

import {
  nextLayerName,
  nextNumberedName,
  sanitizeLayerName,
} from "@/features/editor/lib/layer-names";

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

describe("nextNumberedName", () => {
  it("numbers library items by name, escaping special characters", () => {
    expect(nextNumberedName("T-shirt", [])).toBe("T-shirt 1");
    expect(nextNumberedName("T-shirt", ["T-shirt 1", "T-shirt 4", "Tashirt 9"])).toBe(
      "T-shirt 5",
    );
    expect(nextNumberedName("Sleeve (long)", ["Sleeve (long) 2"])).toBe(
      "Sleeve (long) 3",
    );
  });
});
