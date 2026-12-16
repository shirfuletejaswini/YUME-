"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/use-auth";

import { getLocalWorkspace } from "../workspace";
import { DesignGrid } from "./design-grid";

/**
 * The landing page's list: designs saved in this browser for guests, or a
 * pointer to the dashboard when signed in.
 */
export function HomeDesigns() {
  const auth = useAuth();

  if (auth.status === "loading") return null;
  if (auth.status === "signed-in") {
    return (
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-6">
        <div>
          <h2 className="font-heading text-xl font-medium">
            Your designs are in your account
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Open, rename and organize them from your dashboard.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard">
            Go to your designs
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </section>
    );
  }
  return (
    <DesignGrid
      repository={getLocalWorkspace().projects}
      title="Your designs"
      note="Saved in this browser"
      deleteScope="from this browser"
    />
  );
}
