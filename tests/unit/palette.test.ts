import { describe, expect, it } from "vitest";

import {
  addPaletteColor,
  addPaletteColors,
  normalizeHex,
  PALETTE_MAX_COLORS,
  pushRecentColor,
  removePaletteColor,
  sanitizeColorList,
} from "@/features/palettes/palette";
import { PALETTE_PRESETS } from "@/features/palettes/presets";

describe("palettes", () => {
  it("normalizes hex colors", () => {
    expect(normalizeHex("ABC")).toBe("#aabbcc");
    expect(normalizeHex(" #C8893B ")).toBe("#c8893b");
    expect(normalizeHex("red")).toBeNull();
  });

  it("adds colors without duplicates and within the limit", () => {
    expect(addPaletteColor(["#ffffff"], "#FFF")).toEqual(["#ffffff"]);
    expect(addPaletteColor([], "zz")).toEqual([]);
    expect(addPaletteColors(["#000000"], ["#000000", "#ffffff"])).toEqual([
      "#000000",
      "#ffffff",
    ]);
    const full = Array.from(
      { length: PALETTE_MAX_COLORS },
      (_, i) => `#0000${i.toString(16).padStart(2, "0")}`,
    );
    expect(addPaletteColor(full, "#ffffff")).toHaveLength(PALETTE_MAX_COLORS);
    expect(removePaletteColor(["#000000", "#ffffff"], "#FFF")).toEqual(["#000000"]);
  });

  it("keeps recent colors most-recent first", () => {
    expect(pushRecentColor(["#000000", "#ffffff"], "#fff")).toEqual([
      "#ffffff",
      "#000000",
    ]);
    expect(pushRecentColor(["#000000"], "#111111", 1)).toEqual(["#111111"]);
  });

  it("cleans stored color lists", () => {
    expect(sanitizeColorList("nope", 5)).toEqual([]);
    expect(sanitizeColorList(["#FFF", "#ffffff", 3, "#000"], 5)).toEqual([
      "#ffffff",
      "#000000",
    ]);
  });

  it("ships valid presets", () => {
    PALETTE_PRESETS.forEach((preset) =>
      preset.colors.forEach((color) => expect(normalizeHex(color)).toBe(color)),
    );
  });
});
