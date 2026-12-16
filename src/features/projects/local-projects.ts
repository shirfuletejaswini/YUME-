"use client";

import { createStore, del, entries, get, set } from "idb-keyval";

import {
  createMemoryStorage,
  createProjectRepository,
  type KeyValueStorage,
  type ProjectRepository,
} from "./project-repository";

let repository: ProjectRepository | null = null;

function createIndexedDbStorage(): KeyValueStorage {
  const store = createStore("yume", "projects");
  return {
    get: (key) => get(key, store),
    set: (key, value) => set(key, value, store),
    delete: (key) => del(key, store),
    entries: () => entries<string, unknown>(store),
  };
}

/**
 * Guest project storage (browser IndexedDB). Falls back to memory, which
 * lasts only for the tab, when IndexedDB is unavailable (e.g. some private modes).
 */
export function getLocalProjects(): ProjectRepository {
  if (!repository) {
    const storage =
      typeof indexedDB === "undefined" ? createMemoryStorage() : createIndexedDbStorage();
    repository = createProjectRepository(storage);
  }
  return repository;
}
