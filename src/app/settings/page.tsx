import type { Metadata } from "next";

import { SiteHeader } from "@/components/common/site-header";
import { AccountSettings } from "@/features/auth/components/account-settings";
import { HeaderActions } from "@/features/auth/components/header-actions";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader actions={<HeaderActions />} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 pt-6 pb-24">
        <h1 className="mb-6 font-heading text-4xl font-medium tracking-tight">
          Settings
        </h1>
        <AccountSettings />
      </main>
    </div>
  );
}
