"use client";

import { X } from "lucide-react";
import {
  type DragEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import type { Project } from "@/features/projects/project-schema";

import { EditorController } from "../lib/editor-controller";
import { DRAG_TYPES } from "../lib/drag-types";
import type { ImageLibrary } from "../lib/uploads/image-store";
import type { InsertableKind } from "../lib/fabric/elements";
import { useEditorStore } from "../store/editor-store";
import { addFiles, placeStoredImage } from "./upload-actions";

const INSERTABLE: ReadonlySet<string> = new Set<InsertableKind>([
  "rect",
  "ellipse",
  "triangle",
  "line",
  "text",
]);

type CanvasStageProps = {
  project: Project;
  /** Where the design's uploaded images are read from. */
  images: ImageLibrary;
  /** Called synchronously right before the editor is torn down. */
  onBeforeDispose: () => void;
};

/** Hosts the Fabric canvas and owns the EditorController lifecycle. */
export function CanvasStage({ project, images, onBeforeDispose }: CanvasStageProps) {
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
      images,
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
  }, [project, images]);

  const onDragOver = (event: DragEvent) => {
    const types = event.dataTransfer.types;
    const accepted = [...Object.values(DRAG_TYPES), "Files"];
    if (!accepted.some((type) => types.includes(type))) return;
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
    const storedImage = dataTransfer.getData(DRAG_TYPES.image);
    if (dataTransfer.files.length > 0) {
      event.preventDefault();
      void addFiles([...dataTransfer.files], point);
    } else if (storedImage) {
      event.preventDefault();
      void placeStoredImage(storedImage, point);
    } else if (INSERTABLE.has(kind)) {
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
      <EyedropperOverlay hostRef={hostRef} />
      <CanvasNotice />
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

/**
 * While a color field's eyedropper is active, covers the canvas so a click
 * samples a color instead of selecting or drawing. Esc cancels.
 */
function EyedropperOverlay({ hostRef }: { hostRef: RefObject<HTMLDivElement | null> }) {
  const picking = useEditorStore((s) => s.colorPick !== null);
  const [hover, setHover] = useState<{
    x: number;
    y: number;
    color: string | null;
  } | null>(null);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!picking) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Keep Esc from also clearing the selection the color is meant for.
      event.preventDefault();
      event.stopImmediatePropagation();
      useEditorStore.getState().endColorPick(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      setHover(null);
    };
  }, [picking]);

  if (!picking) return null;

  const pointFor = (event: PointerEvent) => {
    const rect = hostRef.current?.getBoundingClientRect();
    return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null;
  };
  const sample = (point: { x: number; y: number }) =>
    useEditorStore.getState().controller?.sampleColorAt(point) ?? null;

  return (
    <div
      className="absolute inset-0 z-10 cursor-crosshair"
      onPointerMove={(event) => {
        const point = pointFor(event);
        if (!point || frameRef.current !== null) return;
        frameRef.current = requestAnimationFrame(() => {
          frameRef.current = null;
          setHover({ ...point, color: sample(point) });
        });
      }}
      onPointerLeave={() => setHover(null)}
      onPointerDown={(event) => {
        event.preventDefault();
        const point = pointFor(event);
        useEditorStore.getState().endColorPick(point ? sample(point) : null);
      }}
    >
      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-foreground/90 px-3 py-1.5 text-xs text-background shadow-float">
        Click to pick a color · Esc to cancel
      </div>
      {hover?.color && (
        <div
          className="pointer-events-none absolute flex items-center gap-1.5 rounded-lg border bg-background py-1 pr-2 pl-1 text-xs shadow-float"
          style={{ left: hover.x + 16, top: hover.y + 16 }}
        >
          <span
            className="size-5 rounded-md border"
            style={{ backgroundColor: hover.color }}
          />
          <span className="font-mono uppercase">{hover.color}</span>
        </div>
      )}
    </div>
  );
}

const NOTICE_DURATION_MS = 7000;

/** Short messages over the canvas, e.g. files that couldn't be uploaded. */
function CanvasNotice() {
  const notice = useEditorStore((s) => s.notice);
  const dismissNotice = useEditorStore((s) => s.dismissNotice);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismissNotice, NOTICE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [notice, dismissNotice]);

  if (!notice) return null;
  return (
    <div
      role={notice.tone === "error" ? "alert" : "status"}
      className="absolute bottom-4 left-1/2 z-20 flex max-w-md -translate-x-1/2 animate-in items-start gap-3 rounded-xl border bg-card py-2.5 pr-2 pl-4 text-sm shadow-float duration-200 fade-in slide-in-from-bottom-2"
    >
      <p className={notice.tone === "error" ? "text-destructive" : undefined}>
        {notice.message}
      </p>
      <button
        type="button"
        onClick={dismissNotice}
        aria-label="Dismiss"
        className="shrink-0 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
