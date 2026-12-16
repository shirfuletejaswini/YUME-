import type { Metadata } from "next";

import { SiteHeader } from "@/components/common/site-header";
import { HeaderActions } from "@/features/auth/components/header-actions";
import { Dashboard } from "@/features/projects/components/dashboard";

export const metadata: Metadata = { title: "Your designs" };

export default function DashboardPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader actions={<HeaderActions showDashboardLink={false} />} />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pt-6 pb-24">
        <Dashboard />
      </main>
    </div>
  );
}
