"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { StudioSkeleton } from "@/features/editor/components/studio-skeleton";
import { StudioMessage } from "@/features/editor/components/studio-message";

import { createProject } from "../project-schema";
import { getWorkspace } from "../workspace";

/**
 * Creates a new design (in the account when signed in, otherwise in this
 * browser) and replaces the URL with its studio route.
 */
export function NewProjectRedirect() {
  const router = useRouter();
  const startedRef = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Guard against Strict Mode double effects creating two projects.
    if (startedRef.current) return;
    startedRef.current = true;

    const project = createProject();
    getWorkspace()
      .then((workspace) => workspace.projects.save(project))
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
        description="YUME couldn't save a new design. Check your connection and that this site may store data, then try again."
        action={{ label: "Try again", href: "/studio/new", reload: true }}
      />
    );
  }
  return <StudioSkeleton />;
}
