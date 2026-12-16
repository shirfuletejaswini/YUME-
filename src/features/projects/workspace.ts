"use client";

import { getSignedInUserId } from "@/features/auth/use-auth";
import {
  type ImageLibrary,
  localImageLibrary,
} from "@/features/editor/lib/uploads/image-store";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { type CloudImageLibrary, createCloudImageLibrary } from "./cloud-images";
import { createCloudProjectRepository } from "./cloud-projects";
import { getLocalProjects } from "./local-projects";
import type { ProjectRepository } from "./project-repository";

/** Where designs and their uploaded images are kept. */
export type Workspace =
  | { kind: "local"; projects: ProjectRepository; images: ImageLibrary }
  | {
      kind: "cloud";
      userId: string;
      projects: ProjectRepository;
      images: CloudImageLibrary;
    };

let localWorkspace: Workspace | null = null;
let cloudWorkspace: Extract<Workspace, { kind: "cloud" }> | null = null;

/** Designs and images saved in this browser (guest mode). */
export function getLocalWorkspace(): Workspace {
  localWorkspace ??= {
    kind: "local",
    projects: getLocalProjects(),
    images: localImageLibrary,
  };
  return localWorkspace;
}

/**
 * The account workspace for a user. Reused while the same user stays signed
 * in, so saves keep tracking the versions they have seen.
 */
function getCloudWorkspace(userId: string): Extract<Workspace, { kind: "cloud" }> | null {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;
  if (cloudWorkspace?.userId !== userId) {
    cloudWorkspace = {
      kind: "cloud",
      userId,
      projects: createCloudProjectRepository(supabase, userId),
      images: createCloudImageLibrary(supabase, userId),
    };
  }
  return cloudWorkspace;
}

/** The account workspace when signed in, otherwise this browser's. */
export async function getWorkspace(): Promise<Workspace> {
  const userId = await getSignedInUserId();
  return (userId && getCloudWorkspace(userId)) || getLocalWorkspace();
}

/** The account workspace, or null when nobody is signed in. */
export async function getAccountWorkspace(): Promise<Extract<
  Workspace,
  { kind: "cloud" }
> | null> {
  const userId = await getSignedInUserId();
  return userId ? getCloudWorkspace(userId) : null;
}
