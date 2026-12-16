import type { ReactNode } from "react";

import { SiteHeader } from "@/components/common/site-header";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex flex-1 items-start justify-center px-6 pt-8 pb-24 sm:pt-16">
        {children}
      </main>
    </div>
  );
}
