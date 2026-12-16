import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthCardSkeleton } from "@/features/auth/components/auth-card-skeleton";
import { SignInForm } from "@/features/auth/components/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <SignInForm />
    </Suspense>
  );
}
