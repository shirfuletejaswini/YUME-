import { describe, expect, it } from "vitest";

import {
  clampZoom,
  fitArtboardTransform,
  MAX_ZOOM,
  MIN_ZOOM,
  stepZoom,
  wheelDeltaToPixels,
} from "@/features/editor/lib/fabric/viewport";

describe("clampZoom", () => {
  it("keeps zoom within bounds and handles bad input", () => {
    expect(clampZoom(100)).toBe(MAX_ZOOM);
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(Number.NaN)).toBe(1);
    expect(clampZoom(1.5)).toBe(1.5);
  });
});

describe("stepZoom", () => {
  it("moves to the next preset", () => {
    expect(stepZoom(1, "in")).toBe(1.5);
    expect(stepZoom(1, "out")).toBe(0.75);
  });

  it("skips presets too close to the current zoom", () => {
    expect(stepZoom(0.497, "in")).toBe(0.75);
    expect(stepZoom(0.51, "out")).toBe(0.25);
  });

  it("stops at the limits", () => {
    expect(stepZoom(MAX_ZOOM, "in")).toBe(MAX_ZOOM);
    expect(stepZoom(MIN_ZOOM, "out")).toBe(MIN_ZOOM);
  });
});

describe("fitArtboardTransform", () => {
  it("fits and centers the artboard with padding", () => {
    const [zoom, , , , x, y] = fitArtboardTransform(
      { width: 1000, height: 800 },
      { width: 1200, height: 1500 },
      50,
    );
    expect(zoom).toBeCloseTo(700 / 1500);
    expect(x).toBeCloseTo((1000 - 1200 * zoom) / 2);
    expect(y).toBeCloseTo(50);
  });

  it("never produces a zoom outside the allowed range", () => {
    const [zoom] = fitArtboardTransform(
      { width: 10, height: 10 },
      { width: 5000, height: 5000 },
    );
    expect(zoom).toBe(MIN_ZOOM);
  });
});

describe("wheelDeltaToPixels", () => {
  it("converts line and page deltas", () => {
    expect(wheelDeltaToPixels(3, 0, 800)).toBe(3);
    expect(wheelDeltaToPixels(3, 1, 800)).toBe(48);
    expect(wheelDeltaToPixels(1, 2, 800)).toBe(800);
  });
});
