"use client";

import { uploadFiles } from "../lib/uploads/upload";
import { useEditorStore } from "../store/editor-store";

/** Uploads files and reports any that were skipped. */
export async function addFiles(files: File[], point?: { x: number; y: number }) {
  const { controller, workspace, showNotice } = useEditorStore.getState();
  if (!controller || !workspace || files.length === 0) return;
  const outcome = await uploadFiles(controller, workspace.images, files, point);
  if (outcome.added > 0) useEditorStore.getState().markUploadsChanged();
  if (outcome.errors.length > 0) showNotice(outcome.errors.join(" "), "error");
}

/** Places an image from the uploads panel; `data` is the dragged JSON. */
export async function placeStoredImage(data: string, point?: { x: number; y: number }) {
  const { controller, showNotice } = useEditorStore.getState();
  try {
    const { imageId, name } = JSON.parse(data) as { imageId: string; name: string };
    await controller?.insertImage({ imageId, name }, point);
  } catch {
    showNotice("That image couldn't be added.", "error");
  }
}
