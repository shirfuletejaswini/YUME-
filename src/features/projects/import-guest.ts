import { collectImageIds } from "@/features/editor/lib/uploads/image-refs";
import type { StoredImage } from "@/features/editor/lib/uploads/image-store";

import type { ProjectRepository } from "./project-repository";
import type { Project } from "./project-schema";

export interface GuestImportSources {
  /** Designs saved in this browser. */
  local: ProjectRepository;
  /** Reads an uploaded image saved in this browser. */
  getLocalImage: (id: string) => Promise<StoredImage | null>;
  /** The signed-in account. */
  account: ProjectRepository;
  importImage: (image: StoredImage) => Promise<void>;
  onProgress?: (done: number, total: number) => void;
}

export interface GuestImportResult {
  moved: number;
  failed: number;
}

/** Ids of every uploaded image a design uses, across all its views. */
export function projectImageIds(project: Project): string[] {
  const ids = new Set<string>();
  for (const view of project.document.views) {
    collectImageIds(view.canvas).forEach((id) => ids.add(id));
  }
  return [...ids];
}

/**
 * Moves designs saved in this browser into the account: images first, then
 * the design (keeping its id, so links keep working), then the browser copy is
 * removed. A design already in the account is not copied twice. One failure
 * doesn't stop the rest; failed designs stay in the browser to retry.
 */
export async function importGuestDesigns({
  local,
  getLocalImage,
  account,
  importImage,
  onProgress,
}: GuestImportSources): Promise<GuestImportResult> {
  const summaries = await local.list();
  const result: GuestImportResult = { moved: 0, failed: 0 };

  for (const [index, summary] of summaries.entries()) {
    try {
      const project = await local.get(summary.id);
      if (project) {
        for (const imageId of projectImageIds(project)) {
          const image = await getLocalImage(imageId);
          // An image missing from this browser shows as "unavailable" anyway.
          if (image) await importImage(image);
        }
        if (!(await account.get(project.id))) await account.save(project);
        await local.remove(project.id);
        result.moved += 1;
      }
    } catch (error) {
      console.error("Could not move a design to the account", error);
      result.failed += 1;
    }
    onProgress?.(index + 1, summaries.length);
  }
  return result;
}
