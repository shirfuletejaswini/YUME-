"use client";

import { Plus, Shirt } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/use-auth";

import { getAccountWorkspace, type Workspace } from "../workspace";
import { DesignGrid } from "./design-grid";
import { GuestImportBanner } from "./guest-import-banner";

type AccountWorkspace = Extract<Workspace, { kind: "cloud" }>;

/** The signed-in user's designs, plus the offer to bring in browser designs. */
export function Dashboard() {
  const router = useRouter();
  const auth = useAuth();
  const [account, setAccount] = useState<AccountWorkspace | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getAccountWorkspace()
      .then((workspace) => {
        if (cancelled) return;
        if (workspace) setAccount(workspace);
        else router.replace("/login?next=/dashboard");
      })
      .catch((error: unknown) => console.error("Could not open the account", error));
    return () => {
      cancelled = true;
    };
  }, [router]);

  const greeting =
    auth.status === "signed-in" && auth.user.displayName
      ? `Hello, ${auth.user.displayName.split(/\s+/)[0]}`
      : "Your studio";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-4xl font-medium tracking-tight">{greeting}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything here is saved to your account and opens on any device.
          </p>
        </div>
        <Button asChild size="lg" className="h-11 px-5 text-sm">
          <Link href="/studio/new">
            <Plus data-icon="inline-start" />
            New design
          </Link>
        </Button>
      </div>

      {account ? (
        <>
          <GuestImportBanner
            account={account}
            onImported={() => setReloadKey((key) => key + 1)}
          />
          <DesignGrid
            repository={account.projects}
            title="All designs"
            reloadKey={reloadKey}
            deleteScope="from your account"
            emptyState={<EmptyDashboard />}
          />
        </>
      ) : (
        <div
          className="h-40 animate-pulse rounded-2xl bg-muted/60"
          aria-label="Loading designs"
        />
      )}
    </div>
  );
}

function EmptyDashboard() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-plum-soft text-plum">
        <Shirt className="size-6" />
      </span>
      <h2 className="mt-4 font-heading text-xl font-medium">No designs yet</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Start from a garment template, then change its parts, colors and fabrics. It saves
        to your account as you work.
      </p>
      <Button asChild className="mt-6">
        <Link href="/studio/new">Start your first design</Link>
      </Button>
    </div>
  );
}
