import { describe, expect, it, vi } from "vitest";

import { IMAGE_REF_PREFIX } from "@/features/editor/lib/uploads/image-refs";
import type { StoredImage } from "@/features/editor/lib/uploads/image-store";
import { importGuestDesigns, projectImageIds } from "@/features/projects/import-guest";
import {
  createMemoryStorage,
  createProjectRepository,
} from "@/features/projects/project-repository";
import { createProject } from "@/features/projects/project-schema";

function withImage(imageId: string) {
  const project = createProject();
  // Saved designs refer to uploaded images by reference, not by URL.
  project.document.views[0].canvas.objects.push({
    type: "Image",
    imageId,
    src: `${IMAGE_REF_PREFIX}${imageId}`,
  });
  return project;
}

const storedImage = (id: string): StoredImage => ({
  id,
  name: "Swatch",
  width: 10,
  height: 10,
  blob: new Blob(["x"], { type: "image/png" }),
  mimeType: "image/png",
  createdAt: "2026-12-16T00:00:00.000Z",
});

describe("moving browser designs to an account", () => {
  it("moves designs with their images and clears them from the browser", async () => {
    const local = createProjectRepository(createMemoryStorage());
    const account = createProjectRepository(createMemoryStorage());
    const first = withImage("img-1");
    const second = createProject();
    await local.save(first);
    await local.save(second);
    const importImage = vi.fn(async () => {});
    const progress: number[] = [];

    const result = await importGuestDesigns({
      local,
      account,
      getLocalImage: async (id) => (id === "img-1" ? storedImage(id) : null),
      importImage,
      onProgress: (done) => progress.push(done),
    });

    expect(result).toEqual({ moved: 2, failed: 0 });
    expect(importImage).toHaveBeenCalledWith(expect.objectContaining({ id: "img-1" }));
    expect((await account.get(first.id))?.id).toBe(first.id);
    expect(await local.list()).toEqual([]);
    expect(progress).toEqual([1, 2]);
  });

  it("keeps designs that fail in the browser and continues", async () => {
    const local = createProjectRepository(createMemoryStorage());
    const account = createProjectRepository(createMemoryStorage());
    const broken = withImage("img-broken");
    const fine = createProject();
    await local.save(broken);
    await local.save(fine);

    const result = await importGuestDesigns({
      local,
      account,
      getLocalImage: async (id) => storedImage(id),
      importImage: async (image) => {
        if (image.id === "img-broken") throw new Error("upload failed");
      },
    });

    expect(result).toEqual({ moved: 1, failed: 1 });
    expect((await local.list()).map((item) => item.id)).toEqual([broken.id]);
  });

  it("doesn't copy a design that is already in the account", async () => {
    const local = createProjectRepository(createMemoryStorage());
    const account = createProjectRepository(createMemoryStorage());
    const project = createProject();
    await local.save(project);
    await account.save({ ...project, title: "Already moved" });

    await importGuestDesigns({
      local,
      account,
      getLocalImage: async () => null,
      importImage: async () => {},
    });
    expect((await account.get(project.id))?.title).toBe("Already moved");
    expect(await local.list()).toEqual([]);
  });

  it("finds images in every view", () => {
    const project = withImage("front-image");
    project.document.views.push({
      id: "back",
      name: "Back",
      canvas: {
        objects: [
          { type: "Image", imageId: "back-image", src: `${IMAGE_REF_PREFIX}back-image` },
        ],
      },
    });
    expect(projectImageIds(project)).toEqual(["front-image", "back-image"]);
  });
});
