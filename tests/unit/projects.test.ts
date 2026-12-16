import { describe, expect, it } from "vitest";

import {
  createEmptyDocument,
  designDocumentSchema,
  getActiveView,
  withViews,
} from "@/features/editor/lib/document";
import {
  createMemoryStorage,
  createProjectRepository,
} from "@/features/projects/project-repository";
import {
  copyTitle,
  createProject,
  PROJECT_TITLE_MAX_LENGTH,
  projectSchema,
} from "@/features/projects/project-schema";

describe("design document", () => {
  it("creates a valid empty document with a front view", () => {
    const document = createEmptyDocument();
    expect(getActiveView(document).id).toBe("front");
    expect(getActiveView(document).canvas.objects).toEqual([]);
  });

  it("opens documents saved before palettes existed", () => {
    const older: Record<string, unknown> = { ...createEmptyDocument() };
    delete older.palette;
    const parsed = designDocumentSchema.parse(older);
    expect(parsed.palette).toEqual([]);
    expect(
      designDocumentSchema.safeParse({ ...older, palette: ["not a color"] }).success,
    ).toBe(false);
  });

  it("replaces the views without changing the original document", () => {
    const document = createEmptyDocument();
    const back = { version: "7.4.0", objects: [{ type: "Rect" }] };
    const next = withViews(
      document,
      [document.views[0], { id: "back", name: "Back", canvas: back }],
      "back",
    );
    expect(getActiveView(next).canvas).toEqual(back);
    expect(designDocumentSchema.safeParse(next).success).toBe(true);
    expect(getActiveView(document).id).toBe("front");
    expect(document.views).toHaveLength(1);
  });
});

describe("project repository", () => {
  it("saves, reads, lists and removes projects", async () => {
    const repository = createProjectRepository(createMemoryStorage());
    const older = createProject(new Date("2026-01-01T00:00:00Z"));
    const newer = createProject(new Date("2026-02-01T00:00:00Z"));
    await repository.save(older);
    await repository.save(newer);

    expect(await repository.get(older.id)).toEqual(older);
    expect((await repository.list()).map((p) => p.id)).toEqual([newer.id, older.id]);

    await repository.remove(older.id);
    expect(await repository.get(older.id)).toBeNull();
  });

  it("skips corrupted records instead of failing", async () => {
    const storage = createMemoryStorage();
    const repository = createProjectRepository(storage);
    const valid = createProject();
    await repository.save(valid);
    await storage.set("broken", { id: "broken", title: 42 });

    expect(await repository.get("broken")).toBeNull();
    expect((await repository.list()).map((p) => p.id)).toEqual([valid.id]);
  });

  it("refuses to save an invalid project", async () => {
    const repository = createProjectRepository(createMemoryStorage());
    const invalid = { ...createProject(), title: "   " };
    await expect(repository.save(invalid)).rejects.toThrow();
  });
});

describe("renaming and duplicating", () => {
  it("renames and copies designs in this browser", async () => {
    const repository = createProjectRepository(createMemoryStorage());
    const project = createProject();
    await repository.save(project);

    await repository.rename(project.id, "Pleated skirt");
    const copy = await repository.duplicate(project.id);
    expect(copy.title).toBe("Pleated skirt copy");
    expect((await repository.list()).map((item) => item.title).sort()).toEqual([
      "Pleated skirt",
      "Pleated skirt copy",
    ]);
    await expect(repository.rename("missing", "x")).rejects.toThrow();
  });

  it("keeps copy titles within the limit", () => {
    const long = "x".repeat(PROJECT_TITLE_MAX_LENGTH);
    expect(copyTitle(long)).toHaveLength(PROJECT_TITLE_MAX_LENGTH);
    expect(copyTitle(long).endsWith(" copy")).toBe(true);
  });
});

describe("project schema", () => {
  it("rejects non-PNG thumbnails", () => {
    const project = { ...createProject(), thumbnail: "javascript:alert(1)" };
    expect(projectSchema.safeParse(project).success).toBe(false);
  });
});
