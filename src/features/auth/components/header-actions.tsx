"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

import { useAuth } from "../use-auth";
import { AccountMenu } from "./account-menu";

/** Sign-in links for visitors, or the account menu when signed in. */
export function HeaderActions({
  showDashboardLink = true,
}: {
  showDashboardLink?: boolean;
}) {
  const auth = useAuth();

  switch (auth.status) {
    case "loading":
      return <div className="h-9 w-40" aria-hidden="true" />;
    case "unavailable":
      return null;
    case "signed-out":
      return (
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/signup">Create account</Link>
          </Button>
        </div>
      );
    case "signed-in":
      return (
        <div className="flex items-center gap-3">
          {showDashboardLink && (
            <Button asChild variant="ghost">
              <Link href="/dashboard">Your designs</Link>
            </Button>
          )}
          <AccountMenu user={auth.user} />
        </div>
      );
  }
}
