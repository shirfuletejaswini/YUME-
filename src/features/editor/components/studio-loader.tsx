"use client";

import dynamic from "next/dynamic";
import { use, useEffect, useState } from "react";

import { getLocalProjects } from "@/features/projects/local-projects";
import type { Project } from "@/features/projects/project-schema";

import { StudioMessage } from "./studio-message";
import { StudioSkeleton } from "./studio-skeleton";

// Fabric.js needs the DOM, so the editor is client-only.
const Studio = dynamic(() => import("./studio").then((mod) => mod.Studio), {
  ssr: false,
  loading: () => <StudioSkeleton />,
});

type LoadState =
  | { status: "loading" }
  | { status: "ready"; project: Project }
  | { status: "missing" }
  | { status: "error" };

export function StudioLoader({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    getLocalProjects()
      .get(projectId)
      .then((project) => {
        if (!cancelled)
          setState(project ? { status: "ready", project } : { status: "missing" });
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
          description="This design isn't saved in this browser. Guest designs are stored on the device where they were created."
          action={{ label: "Start a new design", href: "/studio/new" }}
        />
      );
    case "error":
      return (
        <StudioMessage
          title="Couldn't open this design"
          description="Your browser's local storage isn't available. Check that site data is allowed, then reload."
          action={{ label: "Reload", href: `/studio/${projectId}`, reload: true }}
        />
      );
    case "ready":
      return <Studio key={state.project.id} project={state.project} />;
  }
}
