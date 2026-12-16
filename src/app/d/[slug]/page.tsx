import type { Metadata } from "next";
import { Suspense } from "react";

import { SiteHeader } from "@/components/common/site-header";
import { HeaderActions } from "@/features/auth/components/header-actions";
import { SharedDesignView } from "@/features/sharing/components/shared-design-view";

export const metadata: Metadata = {
  title: "Shared design",
  // Share links are unlisted: keep them out of search results.
  robots: { index: false, follow: false },
};

export default function SharedDesignPage({ params }: PageProps<"/d/[slug]">) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader actions={<HeaderActions />} />
      <Suspense>
        <SharedDesignView params={params} />
      </Suspense>
    </div>
  );
}
