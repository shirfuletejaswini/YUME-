import type { SupabaseClient } from "@supabase/supabase-js";

import {
  ProjectConflictError,
  ProjectNotFoundError,
  type ProjectRepository,
} from "./project-repository";
import {
  copyProject,
  type Project,
  projectSchema,
  type ProjectSummary,
} from "./project-schema";

const THUMBNAIL_BUCKET = "thumbnails";
/** Signed thumbnail URLs last an hour; lists fetch fresh ones each time. */
const THUMBNAIL_URL_SECONDS = 60 * 60;
const LIST_LIMIT = 500;
/** Postgres "unique_violation". */
const DUPLICATE_KEY = "23505";

/** A `projects` row as YUME reads it. */
export interface ProjectRow {
  id: string;
  title: string;
  document: unknown;
  created_at: string;
  updated_at: string;
}

const PROJECT_COLUMNS = "id, title, document, created_at, updated_at";

/** Converts a database row to a project, or null if it no longer validates. */
export function rowToProject(row: ProjectRow): Project | null {
  const parsed = projectSchema.safeParse({
    id: row.id,
    title: row.title,
    document: row.document,
    thumbnail: null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  });
  if (!parsed.success) {
    console.error("A saved design no longer matches the format", parsed.error);
    return null;
  }
  return parsed.data;
}

/** Where a project's thumbnail is stored: one folder per user. */
export function thumbnailPath(userId: string, projectId: string): string {
  return `${userId}/${projectId}.png`;
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

/**
 * Designs saved in a Supabase account. Row Level Security limits every query
 * to the signed-in user's rows.
 *
 * Saves use optimistic concurrency: each update only applies if the row still
 * has the `updated_at` this copy last saw, so a stale tab can never overwrite
 * newer work. A mismatch raises `ProjectConflictError`.
 */
export function createCloudProjectRepository(
  supabase: SupabaseClient,
  userId: string,
): ProjectRepository {
  /** The `updated_at` of each design as this tab last read or wrote it. */
  const versions = new Map<string, string>();

  /** The thumbnail this tab last uploaded per design, to skip unchanged ones. */
  const uploadedThumbnails = new Map<string, string>();

  const uploadThumbnail = async (projectId: string, dataUrl: string | null) => {
    // Many saves (a rename, a nudge off-screen) leave the picture unchanged.
    if (!dataUrl || uploadedThumbnails.get(projectId) === dataUrl) return;
    try {
      const { error } = await supabase.storage
        .from(THUMBNAIL_BUCKET)
        .upload(thumbnailPath(userId, projectId), await dataUrlToBlob(dataUrl), {
          upsert: true,
          contentType: "image/png",
          cacheControl: "60",
        });
      if (error) throw error;
      uploadedThumbnails.set(projectId, dataUrl);
    } catch (error) {
      // A missing thumbnail only affects the dashboard, so the save still counts.
      console.error("Could not upload the thumbnail", error);
    }
  };

  const get = async (id: string): Promise<Project | null> => {
    const { data, error } = await supabase
      .from("projects")
      .select(PROJECT_COLUMNS)
      .eq("id", id)
      .maybeSingle<ProjectRow>();
    if (error) throw error;
    if (!data) return null;
    versions.set(id, data.updated_at);
    return rowToProject(data);
  };

  const insert = async (project: Project) => {
    const { data, error } = await supabase
      .from("projects")
      .insert({
        id: project.id,
        title: project.title,
        document: project.document,
        schema_version: project.document.schemaVersion,
        thumbnail_path: thumbnailPath(userId, project.id),
        created_at: project.createdAt,
      })
      .select("updated_at")
      .single<{ updated_at: string }>();
    if (error?.code === DUPLICATE_KEY) throw new ProjectConflictError();
    if (error) throw error;
    versions.set(project.id, data.updated_at);
    return data.updated_at;
  };

  const signedThumbnails = async (ids: string[]): Promise<Map<string, string>> => {
    const urls = new Map<string, string>();
    if (ids.length === 0) return urls;
    const { data, error } = await supabase.storage
      .from(THUMBNAIL_BUCKET)
      .createSignedUrls(
        ids.map((id) => thumbnailPath(userId, id)),
        THUMBNAIL_URL_SECONDS,
      );
    if (error) {
      console.error("Could not load thumbnails", error);
      return urls;
    }
    data.forEach((entry, index) => {
      if (entry.signedUrl && !entry.error) urls.set(ids[index], entry.signedUrl);
    });
    return urls;
  };

  return {
    get,

    async save(project) {
      const valid = projectSchema.parse(project);
      const known = versions.get(valid.id);
      if (!known) {
        await insert(valid);
      } else {
        const { data, error } = await supabase
          .from("projects")
          .update({
            title: valid.title,
            document: valid.document,
            schema_version: valid.document.schemaVersion,
          })
          .eq("id", valid.id)
          .eq("updated_at", known)
          .select("updated_at")
          .maybeSingle<{ updated_at: string }>();
        if (error) throw error;
        if (!data) throw new ProjectConflictError();
        versions.set(valid.id, data.updated_at);
      }
      await uploadThumbnail(valid.id, valid.thumbnail);
    },

    async remove(id) {
      const { error } = await supabase.from("projects").delete().eq("id", id);
      if (error) throw error;
      versions.delete(id);
      const { error: storageError } = await supabase.storage
        .from(THUMBNAIL_BUCKET)
        .remove([thumbnailPath(userId, id)]);
      if (storageError) console.error("Could not remove the thumbnail", storageError);
    },

    async list() {
      const { data, error } = await supabase
        .from("projects")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(LIST_LIMIT)
        .returns<Array<Pick<ProjectRow, "id" | "title" | "updated_at">>>();
      if (error) throw error;
      const thumbnails = await signedThumbnails(data.map((row) => row.id));
      return data.map((row): ProjectSummary => ({
        id: row.id,
        title: row.title,
        thumbnail: thumbnails.get(row.id) ?? null,
        updatedAt: new Date(row.updated_at).toISOString(),
      }));
    },

    async rename(id, title) {
      const { title: valid } = projectSchema.pick({ title: true }).parse({ title });
      const { data, error } = await supabase
        .from("projects")
        .update({ title: valid })
        .eq("id", id)
        .select("updated_at")
        .maybeSingle<{ updated_at: string }>();
      if (error) throw error;
      if (!data) throw new ProjectNotFoundError();
      versions.set(id, data.updated_at);
    },

    async duplicate(id) {
      const original = await get(id);
      if (!original) throw new ProjectNotFoundError();
      const copy = copyProject(original);
      const updatedAt = await insert(copy);
      const { error } = await supabase.storage
        .from(THUMBNAIL_BUCKET)
        .copy(thumbnailPath(userId, id), thumbnailPath(userId, copy.id));
      if (error) console.error("Could not copy the thumbnail", error);
      const thumbnails = await signedThumbnails([copy.id]);
      return {
        id: copy.id,
        title: copy.title,
        thumbnail: thumbnails.get(copy.id) ?? null,
        updatedAt: new Date(updatedAt).toISOString(),
      };
    },
  };
}
