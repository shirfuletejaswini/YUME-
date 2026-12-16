"use client";

import { ImageUp, Loader2 } from "lucide-react";
import { type DragEvent, useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { DRAG_TYPES } from "../lib/drag-types";
import type { StoredImageInfo } from "../lib/uploads/image-store";
import { UPLOAD_ACCEPT } from "../lib/uploads/validate";
import { useEditorStore } from "../store/editor-store";
import { PanelHeader, PanelSection } from "./panel-section";
import { addFiles } from "./upload-actions";

/** Upload images and SVGs, and reuse images uploaded before. */
export function UploadsPanel() {
  const controller = useEditorStore((s) => s.controller);
  const workspace = useEditorStore((s) => s.workspace);
  const uploadsVersion = useEditorStore((s) => s.uploadsVersion);
  const inputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<StoredImageInfo[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const refresh = useCallback(() => {
    if (!workspace) return;
    workspace.images
      .list()
      .then(setImages)
      .catch((error: unknown) => console.error("Could not list uploads", error));
  }, [workspace]);
  useEffect(refresh, [refresh, uploadsVersion]);

  const upload = async (files: File[]) => {
    if (files.length === 0) return;
    setUploading(true);
    try {
      await addFiles(files);
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragOver(false);
    void upload([...event.dataTransfer.files]);
  };

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Uploads" />
      <div className="flex-1 overflow-y-auto">
        <div className="p-4">
          <button
            type="button"
            disabled={!controller || uploading}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cn(
              "flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
              "hover:border-plum/40 hover:bg-plum-soft/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60",
              dragOver && "border-plum/50 bg-plum-soft",
            )}
          >
            {uploading ? (
              <Loader2 className="size-6 animate-spin text-plum" />
            ) : (
              <ImageUp className="size-6 text-plum" />
            )}
            <span className="text-sm font-medium">
              {uploading ? "Adding…" : "Upload images"}
            </span>
            <span className="text-xs text-muted-foreground">
              PNG, JPG, WebP or SVG · up to 10 MB
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={UPLOAD_ACCEPT}
            multiple
            hidden
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = "";
              void upload(files);
            }}
          />
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            You can also drop files straight onto the canvas. SVGs become editable vector
            art.
          </p>
        </div>

        <PanelSection title="Your images">
          {images.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {workspace?.kind === "cloud"
                ? "Images you upload are saved to your account to reuse in any design."
                : "Images you upload are kept in this browser to reuse in any design."}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {images.map((image) => (
                <button
                  key={image.id}
                  type="button"
                  draggable
                  disabled={!controller}
                  title={`Add ${image.name}`}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(
                      DRAG_TYPES.image,
                      JSON.stringify({ imageId: image.id, name: image.name }),
                    );
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() =>
                    void controller
                      ?.insertImage({ imageId: image.id, name: image.name })
                      .catch(() =>
                        useEditorStore
                          .getState()
                          .showNotice("That image couldn't be added.", "error"),
                      )
                  }
                  className="group flex flex-col gap-1.5 rounded-xl border bg-background p-1.5 text-left transition-all hover:-translate-y-px hover:border-plum/30 hover:shadow-panel focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-muted/60">
                    {/* eslint-disable-next-line @next/next/no-img-element -- blob or signed URL */}
                    <img
                      src={image.url}
                      alt=""
                      className="max-h-full max-w-full object-contain"
                      draggable={false}
                    />
                  </span>
                  <span className="truncate px-0.5 text-[11px] text-muted-foreground group-hover:text-foreground">
                    {image.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </PanelSection>
      </div>
    </div>
  );
}
