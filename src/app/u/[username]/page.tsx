import type { Metadata } from "next";
import { Suspense } from "react";

import { SiteHeader } from "@/components/common/site-header";
import { HeaderActions } from "@/features/auth/components/header-actions";
import { PortfolioView } from "@/features/sharing/components/portfolio-view";

export const metadata: Metadata = { title: "Portfolio" };

export default function PortfolioPage({ params }: PageProps<"/u/[username]">) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader actions={<HeaderActions />} />
      <Suspense>
        <PortfolioView params={params} />
      </Suspense>
    </div>
  );
}
