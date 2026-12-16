import { describe, expect, it } from "vitest";

import { createEmptyDocument, type DesignDocument } from "@/features/editor/lib/document";
import {
  collectSpec,
  exportFileName,
  formatUsedOn,
  normalizeHex,
  SPEC_MAX_COLORS,
} from "@/features/export/spec";

/** A saved garment group as Fabric serializes it, with two color regions. */
function garment(
  name: string,
  body: Record<string, unknown>,
  sleeves: Record<string, unknown>,
) {
  return {
    type: "Group",
    name,
    asset: {
      kind: "garment",
      libraryId: "t-shirt",
      regions: [
        { id: "body", label: "Body" },
        { id: "sleeves", label: "Sleeves" },
      ],
    },
    objects: [
      { type: "Path", region: "body", ...body },
      { type: "Path", region: "sleeves", ...sleeves },
      // Outlines carry a stroke, not a region: never listed.
      { type: "Path", line: "outline", fill: "", stroke: "#222222" },
    ],
  };
}

function documentWith(front: unknown[], back?: unknown[]): DesignDocument {
  const document = createEmptyDocument();
  document.views[0].canvas.objects =
    front as DesignDocument["views"][0]["canvas"]["objects"];
  if (back) {
    document.views.push({
      id: "back",
      name: "Back",
      canvas: { objects: back as DesignDocument["views"][0]["canvas"]["objects"] },
    });
  }
  return document;
}

describe("spec sheet contents", () => {
  it("lists colors and fabrics with the garment parts that use them", () => {
    const denim = { id: "denim", base: "#2f4a6d", ink: "#c9d3e0", scale: 1.5, angle: 0 };
    const spec = collectSpec(
      documentWith(
        [garment("T-shirt 1", { fill: "#F5F0E8" }, { fill: "#2f4a6d", textile: denim })],
        [garment("T-shirt 1", { fill: "#f5f0e8" }, { fill: "rgb(10, 20, 30)" })],
      ),
    );

    expect(spec.colors).toEqual([
      { hex: "#f5f0e8", usedOn: ["T-shirt 1 · Body"] },
      { hex: "#0a141e", usedOn: ["T-shirt 1 · Sleeves"] },
    ]);
    expect(spec.textiles).toEqual([
      { name: "Denim twill", fill: denim, usedOn: ["T-shirt 1 · Sleeves"] },
    ]);
  });

  it("ignores loose shapes, invalid fabrics and transparent fills", () => {
    const spec = collectSpec(
      documentWith([
        { type: "Rect", fill: "#ff0000", region: "body" },
        garment(
          "Coat",
          { fill: "transparent" },
          { fill: "#111", textile: { id: "nope" } },
        ),
      ]),
    );
    expect(spec.textiles).toEqual([]);
    expect(spec.colors).toEqual([{ hex: "#111111", usedOn: ["Coat · Sleeves"] }]);
  });

  it("keeps the sheet to one page", () => {
    const many = Array.from({ length: SPEC_MAX_COLORS + 5 }, (_, index) =>
      garment(
        `Part ${index}`,
        { fill: `#0000${index.toString(16).padStart(2, "0")}` },
        {},
      ),
    );
    expect(collectSpec(documentWith(many)).colors).toHaveLength(SPEC_MAX_COLORS);
  });
});

describe("where items are used", () => {
  it("groups parts by garment", () => {
    expect(
      formatUsedOn([
        "T-shirt 1 · Body",
        "Coat · Lining",
        "T-shirt 1 · Sleeves",
        "Sticker",
      ]),
    ).toBe("T-shirt 1: Body, Sleeves; Coat: Lining; Sticker");
  });
});

describe("colors", () => {
  it("normalizes hex and rgb colors", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(normalizeHex(" #A1B2C3 ")).toBe("#a1b2c3");
    expect(normalizeHex("rgba(255, 0, 0, 0)")).toBeNull();
    expect(normalizeHex("rgba(255, 0, 0, 0.5)")).toBe("#ff0000");
    expect(normalizeHex("red")).toBeNull();
    expect(normalizeHex(null)).toBeNull();
  });
});

describe("export file names", () => {
  it("makes safe, readable names", () => {
    expect(exportFileName("Linen Shirt", "front@2x", "png")).toBe(
      "linen-shirt-front@2x.png",
    );
    expect(exportFileName("Café / Été!", "spec-sheet", "pdf")).toBe(
      "cafe-ete-spec-sheet.pdf",
    );
    expect(exportFileName("???", "", "png")).toBe("design.png");
  });
});
