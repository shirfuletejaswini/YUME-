import { projectSchema, type Project, type ProjectSummary } from "./project-schema";

/** Minimal async key-value storage, implemented by IndexedDB in the browser. */
export interface KeyValueStorage {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  entries(): Promise<Array<[string, unknown]>>;
}

export interface ProjectRepository {
  get(id: string): Promise<Project | null>;
  save(project: Project): Promise<void>;
  remove(id: string): Promise<void>;
  list(): Promise<ProjectSummary[]>;
}

/**
 * Stores projects in a key-value store. Every read is validated: records that
 * no longer match the schema (corruption, old format) are skipped rather than
 * crashing the editor.
 */
export function createProjectRepository(storage: KeyValueStorage): ProjectRepository {
  return {
    async get(id) {
      const parsed = projectSchema.safeParse(await storage.get(id));
      return parsed.success ? parsed.data : null;
    },

    async save(project) {
      await storage.set(project.id, projectSchema.parse(project));
    },

    async remove(id) {
      await storage.delete(id);
    },

    async list() {
      const summaries: ProjectSummary[] = [];
      for (const [, value] of await storage.entries()) {
        const parsed = projectSchema.safeParse(value);
        if (!parsed.success) continue;
        const { id, title, thumbnail, updatedAt } = parsed.data;
        summaries.push({ id, title, thumbnail, updatedAt });
      }
      return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
  };
}

/** In-memory storage, used by tests and as a fallback when IndexedDB is unavailable. */
export function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, unknown>();
  return {
    async get(key) {
      return structuredClone(map.get(key));
    },
    async set(key, value) {
      map.set(key, structuredClone(value));
    },
    async delete(key) {
      map.delete(key);
    },
    async entries() {
      return [...map.entries()].map(([k, v]) => [k, structuredClone(v)]);
    },
  };
}
