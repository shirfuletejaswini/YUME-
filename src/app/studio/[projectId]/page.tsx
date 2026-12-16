import type { Metadata } from "next";
import { Suspense } from "react";

import { StudioLoader } from "@/features/editor/components/studio-loader";
import { StudioSkeleton } from "@/features/editor/components/studio-skeleton";

export const metadata: Metadata = { title: "Studio" };

export default function StudioPage({ params }: PageProps<"/studio/[projectId]">) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <StudioLoader params={params} />
    </Suspense>
  );
}
