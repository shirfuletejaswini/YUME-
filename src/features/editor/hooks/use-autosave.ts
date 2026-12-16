"use client";

import { useCallback, useEffect, useRef } from "react";

import { getLocalProjects } from "@/features/projects/local-projects";
import type { Project } from "@/features/projects/project-schema";

import { AUTOSAVE_DELAY_MS } from "../constants";
import { withViews } from "../lib/document";
import { useEditorStore } from "../store/editor-store";

/**
 * Saves the open project to local (guest) storage shortly after each change
 * and immediately when the tab is hidden.
 *
 * Returns `saveNow`, which captures the canvas synchronously (so it is safe to
 * call right before the editor is disposed) and then writes in the background.
 */
export function useAutosave(initialProject: Project): () => void {
  const projectRef = useRef(initialProject);
  const savedRevisionRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  const saveNow = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const { controller, title, palette, setSaveStatus } = useEditorStore.getState();
    if (!controller) return;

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
      .then(() => getLocalProjects().save(next))
      .then(() => {
        const latest = useEditorStore.getState().revision;
        useEditorStore
          .getState()
          .setSaveStatus(latest === revision ? "saved" : "unsaved");
      })
      .catch((error: unknown) => {
        console.error("Autosave failed", error);
        savedRevisionRef.current = -1; // force a retry on the next change
        useEditorStore.getState().setSaveStatus("error");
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
