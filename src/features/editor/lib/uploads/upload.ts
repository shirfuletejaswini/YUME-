"use client";

import type { EditorController } from "../editor-controller";
import type { ImageLibrary } from "./image-store";
import { prepareRasterImage, sanitizeSvg } from "./process";
import {
  checkUpload,
  layerNameFromFile,
  MAX_FILES_PER_UPLOAD,
  UploadError,
} from "./validate";

export interface UploadOutcome {
  added: number;
  /** User-facing messages for files that were skipped. */
  errors: string[];
}

/**
 * Validates, processes and places files on the canvas, one after another so
 * they stack in order. Rasters go to the image library (this browser or the
 * account); SVGs become vector art. With a drop point, files are placed there.
 */
export async function uploadFiles(
  controller: EditorController,
  images: ImageLibrary,
  files: readonly File[],
  viewportPoint?: { x: number; y: number },
): Promise<UploadOutcome> {
  const outcome: UploadOutcome = { added: 0, errors: [] };
  if (files.length > MAX_FILES_PER_UPLOAD) {
    outcome.errors.push(`Only the first ${MAX_FILES_PER_UPLOAD} files were uploaded.`);
  }

  for (const file of files.slice(0, MAX_FILES_PER_UPLOAD)) {
    const check = checkUpload(file);
    if (!check.ok) {
      outcome.errors.push(check.error);
      continue;
    }
    const name = layerNameFromFile(
      file.name,
      check.kind === "svg" ? "Vector art" : "Image",
    );
    try {
      if (check.kind === "svg") {
        await controller.insertSvg(sanitizeSvg(await file.text()), name, viewportPoint);
      } else {
        const prepared = await prepareRasterImage(file, check.mimeType);
        const { id } = await images.save({ name, mimeType: check.mimeType, ...prepared });
        await controller.insertImage({ imageId: id, name }, viewportPoint);
      }
      outcome.added += 1;
    } catch (error) {
      if (error instanceof UploadError) {
        outcome.errors.push(error.message);
      } else {
        console.error("Upload failed", error);
        outcome.errors.push(`${file.name} couldn't be added.`);
      }
    }
  }
  return outcome;
}
