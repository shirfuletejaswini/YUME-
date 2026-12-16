import { describe, expect, it } from "vitest";

import {
  collectImageIds,
  IMAGE_REF_PREFIX,
  resolveImageRefs,
  toImageRefs,
} from "@/features/editor/lib/uploads/image-refs";
import {
  checkUpload,
  downscaleFactor,
  layerNameFromFile,
  MAX_UPLOAD_BYTES,
  sniffImageType,
} from "@/features/editor/lib/uploads/validate";

describe("upload validation", () => {
  it("accepts supported images by type or extension", () => {
    expect(checkUpload({ name: "a.png", type: "image/png", size: 10 })).toMatchObject({
      ok: true,
      kind: "raster",
    });
    expect(checkUpload({ name: "logo.SVG", type: "", size: 10 })).toMatchObject({
      ok: true,
      kind: "svg",
      mimeType: "image/svg+xml",
    });
    expect(
      checkUpload({ name: "photo.jpg", type: "application/octet-stream", size: 10 }),
    ).toMatchObject({ ok: true, mimeType: "image/jpeg" });
  });

  it("rejects other types, empty and oversized files", () => {
    expect(checkUpload({ name: "a.gif", type: "image/gif", size: 10 }).ok).toBe(false);
    expect(checkUpload({ name: "a.exe", type: "", size: 10 }).ok).toBe(false);
    expect(checkUpload({ name: "a.png", type: "image/png", size: 0 }).ok).toBe(false);
    expect(
      checkUpload({ name: "a.png", type: "image/png", size: MAX_UPLOAD_BYTES + 1 }),
    ).toMatchObject({ ok: false, error: "a.png is larger than 10 MB." });
  });

  it("names layers after files", () => {
    expect(layerNameFromFile("Moodboard_final.v2.jpg")).toBe("Moodboard final.v2");
    expect(layerNameFromFile(".png")).toBe("Image");
  });

  it("only scales images down", () => {
    expect(downscaleFactor(4000, 1000)).toBe(0.5);
    expect(downscaleFactor(800, 600)).toBe(1);
  });
});

describe("image references", () => {
  const canvas = {
    objects: [
      { type: "Image", imageId: "a", src: "blob:http://x/1" },
      { type: "Rect" },
      {
        type: "Group",
        objects: [{ type: "Image", imageId: "b", src: "blob:http://x/2" }],
      },
      { type: "Image", src: "data:image/png;base64,AAA" },
    ],
  };

  it("stores references instead of image data, including inside groups", () => {
    const stored = toImageRefs(canvas);
    expect(stored.objects[0]).toMatchObject({ src: `${IMAGE_REF_PREFIX}a` });
    expect(stored.objects[2]).toMatchObject({
      objects: [{ src: `${IMAGE_REF_PREFIX}b` }],
    });
    // Images without a stored id are left as they are.
    expect(stored.objects[3]).toEqual(canvas.objects[3]);
    expect(collectImageIds(stored)).toEqual(["a", "b"]);
  });

  it("resolves references and falls back for missing images", () => {
    const resolved = resolveImageRefs(
      toImageRefs(canvas),
      new Map([["a", "blob:new"]]),
      "data:missing",
    );
    expect(resolved.objects[0]).toMatchObject({ src: "blob:new" });
    expect(resolved.objects[2]).toMatchObject({ objects: [{ src: "data:missing" }] });
  });
});

describe("image type detection", () => {
  it("recognizes PNG, JPEG and WebP by their first bytes", () => {
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe(
      "image/png",
    );
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
    expect(sniffImageType(webp)).toBe("image/webp");
    expect(sniffImageType(new TextEncoder().encode("GIF89a"))).toBeNull();
  });
});
