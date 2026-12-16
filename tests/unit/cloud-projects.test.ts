import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import {
  createCloudProjectRepository,
  rowToProject,
  thumbnailPath,
} from "@/features/projects/cloud-projects";
import { ProjectConflictError } from "@/features/projects/project-repository";
import { createProject } from "@/features/projects/project-schema";

interface Row {
  id: string;
  title: string;
  document: unknown;
  created_at: string;
  updated_at: string;
}

/**
 * A tiny stand-in for the Supabase client: just the `projects` queries and
 * storage calls the repository makes, with `updated_at` set on every write
 * like the database trigger.
 */
function createFakeSupabase() {
  const rows = new Map<string, Row>();
  let tick = 0;
  const stamp = () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)).toISOString();

  class Query {
    private filters: Array<[string, unknown]> = [];
    private op: "select" | "insert" | "update" | "delete" = "select";
    private payload: Record<string, unknown> = {};

    select() {
      return this;
    }
    order() {
      return this;
    }
    limit() {
      return this;
    }
    returns() {
      return this;
    }
    eq(column: string, value: unknown) {
      this.filters.push([column, value]);
      return this;
    }
    insert(payload: Record<string, unknown>) {
      this.op = "insert";
      this.payload = payload;
      return this;
    }
    update(payload: Record<string, unknown>) {
      this.op = "update";
      this.payload = payload;
      return this;
    }
    delete() {
      this.op = "delete";
      return this;
    }

    private matching(): Row[] {
      return [...rows.values()].filter((row) =>
        this.filters.every(([column, value]) => row[column as keyof Row] === value),
      );
    }

    private run(): { data: Row[]; error: { code: string } | null } {
      if (this.op === "insert") {
        const id = this.payload.id as string;
        if (rows.has(id)) return { data: [], error: { code: "23505" } };
        const time = stamp();
        const row: Row = {
          id,
          title: this.payload.title as string,
          document: this.payload.document,
          created_at: (this.payload.created_at as string) ?? time,
          updated_at: time,
        };
        rows.set(id, row);
        return { data: [row], error: null };
      }
      const found = this.matching();
      if (this.op === "update") {
        found.forEach((row) => Object.assign(row, this.payload, { updated_at: stamp() }));
      }
      if (this.op === "delete") found.forEach((row) => rows.delete(row.id));
      return { data: found, error: null };
    }

    maybeSingle() {
      const { data, error } = this.run();
      return Promise.resolve({ data: data[0] ?? null, error });
    }
    single() {
      return this.maybeSingle();
    }
    then(resolve: (value: { data: Row[]; error: unknown }) => void) {
      resolve(this.run());
    }
  }

  const uploads: string[] = [];
  const storage = {
    from: () => ({
      upload: async (path: string) => {
        uploads.push(path);
        return { error: null };
      },
      remove: async () => ({ error: null }),
      copy: async () => ({ error: null }),
      createSignedUrls: async (paths: string[]) => ({
        data: paths.map((path) => ({ signedUrl: `signed:${path}`, error: null })),
        error: null,
      }),
    }),
  };

  const client = { from: () => new Query(), storage } as unknown as SupabaseClient;
  return {
    client,
    rows,
    uploads,
    touch: (id: string) => (rows.get(id)!.updated_at = stamp()),
  };
}

describe("account designs", () => {
  it("creates, reads, lists and updates designs", async () => {
    const fake = createFakeSupabase();
    const repository = createCloudProjectRepository(fake.client, "user-1");
    const project = createProject();

    await repository.save(project);
    await repository.save({ ...project, title: "Linen shirt" });
    expect((await repository.get(project.id))?.title).toBe("Linen shirt");

    const [summary] = await repository.list();
    expect(summary).toMatchObject({
      id: project.id,
      title: "Linen shirt",
      thumbnail: `signed:user-1/${project.id}.png`,
    });
  });

  it("refuses to overwrite a design changed elsewhere", async () => {
    const fake = createFakeSupabase();
    const project = createProject();
    const thisTab = createCloudProjectRepository(fake.client, "user-1");
    await thisTab.save(project);

    // Another tab or device saves in between.
    fake.touch(project.id);
    await expect(thisTab.save({ ...project, title: "Stale" })).rejects.toBeInstanceOf(
      ProjectConflictError,
    );
    expect(fake.rows.get(project.id)?.title).toBe(project.title);
  });

  it("treats saving a design that exists but was never loaded here as a conflict", async () => {
    const fake = createFakeSupabase();
    const project = createProject();
    await createCloudProjectRepository(fake.client, "user-1").save(project);

    const otherDevice = createCloudProjectRepository(fake.client, "user-1");
    await expect(otherDevice.save(project)).rejects.toBeInstanceOf(ProjectConflictError);
  });

  it("renames and duplicates", async () => {
    const fake = createFakeSupabase();
    const repository = createCloudProjectRepository(fake.client, "user-1");
    const project = createProject();
    await repository.save(project);

    await repository.rename(project.id, "Wool coat");
    const copy = await repository.duplicate(project.id);
    expect(copy.title).toBe("Wool coat copy");
    expect(copy.id).not.toBe(project.id);
    expect(fake.rows.size).toBe(2);
    // Renaming updated the version, so the next save still applies.
    await expect(
      repository.save({ ...project, title: "Wool coat" }),
    ).resolves.toBeUndefined();
  });
});

describe("thumbnails", () => {
  it("uploads a thumbnail only when it changed", async () => {
    const fake = createFakeSupabase();
    const repository = createCloudProjectRepository(fake.client, "user-1");
    const project = { ...createProject(), thumbnail: "data:image/png;base64,AAAA" };
    // The fake storage never reads the data URL, so any value will do.
    globalThis.fetch ??= (async () => new Response("")) as typeof fetch;

    await repository.save(project);
    await repository.save({ ...project, title: "Renamed" });
    expect(fake.uploads).toHaveLength(1);
    await repository.save({ ...project, thumbnail: "data:image/png;base64,BBBB" });
    expect(fake.uploads).toHaveLength(2);
  });
});

describe("database rows", () => {
  it("converts rows and skips ones that no longer validate", () => {
    const project = createProject();
    const row = {
      id: project.id,
      title: project.title,
      document: project.document,
      created_at: "2026-12-16T10:00:00.123456+00:00",
      updated_at: "2026-12-16T11:00:00+00:00",
    };
    expect(rowToProject(row)).toMatchObject({
      id: project.id,
      thumbnail: null,
      createdAt: "2026-12-16T10:00:00.123Z",
    });
    expect(rowToProject({ ...row, document: { nonsense: true } })).toBeNull();
    expect(thumbnailPath("u", "p")).toBe("u/p.png");
  });
});
