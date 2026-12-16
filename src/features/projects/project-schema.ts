import { z } from "zod";

import {
  createEmptyDocument,
  designDocumentSchema,
} from "@/features/editor/lib/document";

export const PROJECT_TITLE_MAX_LENGTH = 80;
export const DEFAULT_PROJECT_TITLE = "Untitled design";

export const projectTitleSchema = z
  .string()
  .trim()
  .min(1, "Give your design a name")
  .max(PROJECT_TITLE_MAX_LENGTH, `Keep it under ${PROJECT_TITLE_MAX_LENGTH} characters`);

export const projectSchema = z.object({
  id: z.uuid(),
  title: projectTitleSchema,
  document: designDocumentSchema,
  /** Small PNG data URL of the artboard, used in project lists. */
  thumbnail: z.string().startsWith("data:image/png;base64,").nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type Project = z.infer<typeof projectSchema>;

export type ProjectSummary = Pick<Project, "id" | "title" | "thumbnail" | "updatedAt">;

export function createProject(
  now: Date = new Date(),
  id: string = crypto.randomUUID(),
): Project {
  const timestamp = now.toISOString();
  return {
    id,
    title: DEFAULT_PROJECT_TITLE,
    document: createEmptyDocument(),
    thumbnail: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}
