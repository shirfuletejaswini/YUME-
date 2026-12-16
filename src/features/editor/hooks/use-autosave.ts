"use client";

import { useCallback, useEffect, useRef } from "react";

import {
  ProjectConflictError,
  type ProjectRepository,
} from "@/features/projects/project-repository";
import type { Project } from "@/features/projects/project-schema";

import { AUTOSAVE_DELAY_MS } from "../constants";
import { withViews } from "../lib/document";
import { useEditorStore } from "../store/editor-store";

const CONFLICT_MESSAGE =
  "This design was changed in another tab or on another device, so YUME stopped saving here to avoid overwriting it. Reload to continue with the latest version.";

/**
 * Saves the open project (to this browser or the account) shortly after each
 * change and immediately when the tab is hidden.
 *
 * Returns `saveNow`, which captures the canvas synchronously (so it is safe to
 * call right before the editor is disposed) and then writes in the background.
 */
export function useAutosave(
  initialProject: Project,
  repository: ProjectRepository,
): () => void {
  const projectRef = useRef(initialProject);
  const repositoryRef = useRef(repository);
  /** Set after a conflict: saving again would overwrite someone else's work. */
  const stoppedRef = useRef(false);
  const savedRevisionRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  const saveNow = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const { controller, title, palette, setSaveStatus } = useEditorStore.getState();
    if (!controller || stoppedRef.current) return;

    // Capture synchronously: pending edits first, then the snapshot.
    controller.flushPendingCommit();
    const revision = useEditorStore.getState().revision;
    if (revision === savedRevisionRef.current) return;

    const next: Project = {
      ...projectRef.current,
      title: title.trim() || projectRef.current.title,
      document: {
        ...withViews(
          projectRef.current.document,
          controller.serializeViews(),
          controller.getActiveViewId(),
        ),
        palette,
      },
      thumbnail: controller.createThumbnail(),
      updatedAt: new Date().toISOString(),
    };
    projectRef.current = next;
    savedRevisionRef.current = revision;
    setSaveStatus("saving");

    // Writes are queued so an older snapshot never overwrites a newer one.
    queueRef.current = queueRef.current
      .then(async () => {
        if (stoppedRef.current) return;
        await repositoryRef.current.save(next);
        const latest = useEditorStore.getState().revision;
        useEditorStore
          .getState()
          .setSaveStatus(latest === revision ? "saved" : "unsaved");
      })
      .catch((error: unknown) => {
        const store = useEditorStore.getState();
        store.setSaveStatus("error");
        if (error instanceof ProjectConflictError) {
          stoppedRef.current = true;
          store.showNotice(CONFLICT_MESSAGE, "error");
          return;
        }
        console.error("Autosave failed", error);
        savedRevisionRef.current = -1; // force a retry on the next change
      });
  }, []);

  useEffect(() => {
    savedRevisionRef.current = useEditorStore.getState().revision;

    const unsubscribe = useEditorStore.subscribe((state, previous) => {
      if (state.revision === previous.revision) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(saveNow, AUTOSAVE_DELAY_MS);
    });

    const onHide = () => {
      if (document.visibilityState === "hidden") saveNow();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", saveNow);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", saveNow);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [saveNow]);

  return saveNow;
}
