"use client";

import dynamic from "next/dynamic";
import { use, useEffect, useState } from "react";

import type { Project } from "@/features/projects/project-schema";
import {
  getLocalWorkspace,
  getWorkspace,
  type Workspace,
} from "@/features/projects/workspace";

import { StudioMessage } from "./studio-message";
import { StudioSkeleton } from "./studio-skeleton";

// Fabric.js needs the DOM, so the editor is client-only.
const Studio = dynamic(() => import("./studio").then((mod) => mod.Studio), {
  ssr: false,
  loading: () => <StudioSkeleton />,
});

type LoadState =
  | { status: "loading" }
  | { status: "ready"; project: Project; workspace: Workspace }
  | { status: "missing"; signedIn: boolean }
  | { status: "error" };

export function StudioLoader({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    findProject(projectId)
      .then((found) => {
        if (!cancelled) setState(found);
      })
      .catch((error: unknown) => {
        console.error("Could not open project", error);
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  switch (state.status) {
    case "loading":
      return <StudioSkeleton />;
    case "missing":
      return (
        <StudioMessage
          title="Design not found"
          description={
            state.signedIn
              ? "This design isn't in your account or saved in this browser. It may have been deleted."
              : "This design isn't saved in this browser. If it's in your account, sign in to open it."
          }
          action={{ label: "Start a new design", href: "/studio/new" }}
        />
      );
    case "error":
      return (
        <StudioMessage
          title="Couldn't open this design"
          description="YUME couldn't load this design. Check your connection and that this site may store data, then reload."
          action={{ label: "Reload", href: `/studio/${projectId}`, reload: true }}
        />
      );
    case "ready":
      return (
        <Studio
          key={state.project.id}
          project={state.project}
          workspace={state.workspace}
        />
      );
  }
}

/**
 * Looks for a design in the account (when signed in), then in this browser,
 * so guest designs not yet moved to the account still open.
 */
async function findProject(id: string): Promise<LoadState> {
  const workspace = await getWorkspace();
  const project = await workspace.projects.get(id);
  if (project) return { status: "ready", project, workspace };

  if (workspace.kind === "cloud") {
    const local = getLocalWorkspace();
    const guestProject = await local.projects.get(id);
    if (guestProject) return { status: "ready", project: guestProject, workspace: local };
  }
  return { status: "missing", signedIn: workspace.kind === "cloud" };
}
