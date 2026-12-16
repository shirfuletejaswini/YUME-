import { describe, expect, it } from "vitest";

import {
  clampTextileScale,
  createTextileFill,
  normalizeAngle,
  sanitizeTextileFill,
  TEXTILE_CATEGORIES,
  TEXTILES,
} from "@/features/library/textiles";

describe("textiles", () => {
  it("has unique ids in known categories", () => {
    const ids = TEXTILES.map((textile) => textile.id);
    expect(new Set(ids).size).toBe(ids.length);
    const categories = new Set(TEXTILE_CATEGORIES.map((category) => category.id));
    TEXTILES.forEach((textile) => expect(categories).toContain(textile.category));
  });

  it("creates fills with default colors", () => {
    expect(createTextileFill("gingham")).toMatchObject({
      id: "gingham",
      scale: 1,
      angle: 0,
    });
    expect(createTextileFill("missing")).toBeNull();
  });

  it("clamps scale and normalizes angle", () => {
    expect(clampTextileScale(10)).toBe(4);
    expect(clampTextileScale(0)).toBe(0.25);
    expect(clampTextileScale(Number.NaN)).toBe(1);
    expect(normalizeAngle(-30)).toBe(330);
    expect(normalizeAngle(725)).toBe(5);
  });

  it("rejects malformed stored fills", () => {
    expect(sanitizeTextileFill(null)).toBeNull();
    expect(
      sanitizeTextileFill({ id: "nope", base: "#ffffff", ink: "#000000" }),
    ).toBeNull();
    expect(sanitizeTextileFill({ id: "denim", base: "red", ink: "#000000" })).toBeNull();
    expect(
      sanitizeTextileFill({
        id: "denim",
        base: "#AABBCC",
        ink: "#000000",
        scale: 99,
        angle: -90,
      }),
    ).toEqual({ id: "denim", base: "#aabbcc", ink: "#000000", scale: 4, angle: 270 });
  });
});
