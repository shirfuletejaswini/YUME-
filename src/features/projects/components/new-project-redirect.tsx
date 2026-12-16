"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { StudioSkeleton } from "@/features/editor/components/studio-skeleton";
import { StudioMessage } from "@/features/editor/components/studio-message";

import { getLocalProjects } from "../local-projects";
import { createProject } from "../project-schema";

/** Creates a new guest project and replaces the URL with its studio route. */
export function NewProjectRedirect() {
  const router = useRouter();
  const startedRef = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Guard against Strict Mode double effects creating two projects.
    if (startedRef.current) return;
    startedRef.current = true;

    const project = createProject();
    getLocalProjects()
      .save(project)
      .then(() => router.replace(`/studio/${project.id}`))
      .catch((error: unknown) => {
        console.error("Could not create project", error);
        setFailed(true);
      });
  }, [router]);

  if (failed) {
    return (
      <StudioMessage
        title="Couldn't create a new design"
        description="Your browser blocked local storage. Check that cookies and site data are allowed, then try again."
        action={{ label: "Try again", href: "/studio/new", reload: true }}
      />
    );
  }
  return <StudioSkeleton />;
}
