"use client";

import { type DragEvent, useEffect, useRef, useState } from "react";

import type { Project } from "@/features/projects/project-schema";

import { EditorController } from "../lib/editor-controller";
import { DRAG_TYPES } from "../lib/drag-types";
import type { InsertableKind } from "../lib/fabric/elements";
import { useEditorStore } from "../store/editor-store";

const INSERTABLE: ReadonlySet<string> = new Set<InsertableKind>([
  "rect",
  "ellipse",
  "triangle",
  "line",
  "text",
]);

type CanvasStageProps = {
  project: Project;
  /** Called synchronously right before the editor is torn down. */
  onBeforeDispose: () => void;
};

/** Hosts the Fabric canvas and owns the EditorController lifecycle. */
export function CanvasStage({ project, onBeforeDispose }: CanvasStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const beforeDisposeRef = useRef(onBeforeDispose);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    beforeDisposeRef.current = onBeforeDispose;
  }, [onBeforeDispose]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let controller: EditorController | null = null;
    let cancelled = false;

    EditorController.create({
      host,
      artboard: project.document.artboard,
      views: project.document.views,
      activeViewId: project.document.activeViewId,
      onStateChange: (state) => useEditorStore.getState().syncFromController(state),
      onDocumentChange: () => useEditorStore.getState().markDocumentChanged(),
    })
      .then((created) => {
        if (cancelled) {
          created.dispose();
          return;
        }
        controller = created;
        useEditorStore.getState().attachController(created);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        console.error("Could not load the design", error);
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      if (controller) {
        beforeDisposeRef.current();
        useEditorStore.getState().attachController(null);
        controller.dispose();
      }
    };
  }, [project]);

  const onDragOver = (event: DragEvent) => {
    const types = event.dataTransfer.types;
    if (!Object.values(DRAG_TYPES).some((type) => types.includes(type))) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragActive(true);
  };

  const onDrop = (event: DragEvent) => {
    setDragActive(false);
    const controller = useEditorStore.getState().controller;
    if (!controller || !hostRef.current) return;
    const rect = hostRef.current.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const { dataTransfer } = event;

    const kind = dataTransfer.getData(DRAG_TYPES.element);
    const assetId = dataTransfer.getData(DRAG_TYPES.asset);
    const textileId = dataTransfer.getData(DRAG_TYPES.textile);
    if (INSERTABLE.has(kind)) {
      event.preventDefault();
      controller.insertElement(kind as InsertableKind, point);
    } else if (assetId) {
      event.preventDefault();
      controller.insertAsset(assetId, point);
    } else if (textileId) {
      event.preventDefault();
      controller.applyTextile(textileId, point);
    }
  };

  return (
    <div className="relative size-full">
      <div
        ref={hostRef}
        className="absolute inset-0 overflow-hidden"
        onDragOver={onDragOver}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        aria-label="Design canvas"
        role="application"
      />
      {dragActive && (
        <div className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-dashed border-plum/40 bg-plum/5" />
      )}
      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="size-6 animate-spin rounded-full border-2 border-plum/20 border-t-plum" />
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <div className="max-w-sm rounded-2xl bg-card p-6 text-center shadow-float">
            <p className="font-medium">This design couldn&apos;t be opened</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Its saved data may be damaged. Your other designs are not affected.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
