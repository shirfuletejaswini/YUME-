import {
  copyProject,
  projectSchema,
  type Project,
  type ProjectSummary,
} from "./project-schema";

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
  /** Summaries, most recently edited first. */
  list(): Promise<ProjectSummary[]>;
  rename(id: string, title: string): Promise<void>;
  /** Copies a design (thumbnail included) and returns the copy's summary. */
  duplicate(id: string): Promise<ProjectSummary>;
}

/** Thrown when a design changed elsewhere since this copy was loaded. */
export class ProjectConflictError extends Error {
  constructor() {
    super("This design was changed somewhere else.");
    this.name = "ProjectConflictError";
  }
}

/** Thrown when a design no longer exists. */
export class ProjectNotFoundError extends Error {
  constructor() {
    super("This design no longer exists.");
    this.name = "ProjectNotFoundError";
  }
}

export function toSummary(project: Project): ProjectSummary {
  const { id, title, thumbnail, updatedAt } = project;
  return { id, title, thumbnail, updatedAt };
}

/**
 * Stores projects in a key-value store. Every read is validated: records that
 * no longer match the schema (corruption, old format) are skipped rather than
 * crashing the editor.
 */
export function createProjectRepository(storage: KeyValueStorage): ProjectRepository {
  const get = async (id: string): Promise<Project | null> => {
    const parsed = projectSchema.safeParse(await storage.get(id));
    return parsed.success ? parsed.data : null;
  };
  const getExisting = async (id: string): Promise<Project> => {
    const project = await get(id);
    if (!project) throw new ProjectNotFoundError();
    return project;
  };

  return {
    get,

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
        summaries.push(toSummary(parsed.data));
      }
      return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async rename(id, title) {
      const project = await getExisting(id);
      await storage.set(
        id,
        projectSchema.parse({ ...project, title, updatedAt: new Date().toISOString() }),
      );
    },

    async duplicate(id) {
      const copy = copyProject(await getExisting(id));
      await storage.set(copy.id, projectSchema.parse(copy));
      return toSummary(copy);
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
