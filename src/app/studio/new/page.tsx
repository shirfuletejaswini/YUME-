import type { Metadata } from "next";

import { NewProjectRedirect } from "@/features/projects/components/new-project-redirect";

export const metadata: Metadata = { title: "New design" };

export default function NewStudioPage() {
  return <NewProjectRedirect />;
}
