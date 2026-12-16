"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

import { AFTER_SIGN_IN_PATH } from "../routes";
import { useAuth } from "../use-auth";
import { AuthCard } from "./auth-form-parts";
import { AuthCardSkeleton } from "./auth-card-skeleton";
import { NewPasswordForm } from "./new-password-form";

/** Where a password reset link lands, already signed in by the link. */
export function ResetPassword() {
  const router = useRouter();
  const auth = useAuth();

  if (auth.status === "loading") return <AuthCardSkeleton />;

  if (auth.status !== "signed-in") {
    return (
      <AuthCard
        title="This link has expired"
        description="Reset links work once and only for a short time. Request a new one to choose a password."
      >
        <Button asChild className="h-10 w-full">
          <Link href="/forgot-password">Send a new link</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      description={`For ${auth.user.email}. You'll stay signed in on this device.`}
    >
      <NewPasswordForm
        submitLabel="Save password"
        onDone={() => router.replace(AFTER_SIGN_IN_PATH)}
      />
    </AuthCard>
  );
}
