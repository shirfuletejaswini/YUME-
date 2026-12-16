"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { describeAuthError } from "../auth-errors";
import { AFTER_SIGN_IN_PATH } from "../routes";
import {
  type FieldErrors,
  safeNextPath,
  signInSchema,
  validateForm,
} from "../validation";
import { AuthCard, FormAlert, FormField, readForm } from "./auth-form-parts";

const LINK_ERROR =
  "That link couldn't sign you in here. If you just confirmed your email, it worked: sign in below. Password reset links expire, so request a new one if needed.";

export function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"), AFTER_SIGN_IN_PATH);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(
    searchParams.get("error") === "link" ? LINK_ERROR : null,
  );
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { data, errors: invalid } = validateForm(
      signInSchema,
      readForm(event.currentTarget),
    );
    setErrors(invalid ?? {});
    setFormError(null);
    if (!data) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setPending(true);
    const { error } = await supabase.auth.signInWithPassword(data);
    if (error) {
      setFormError(describeAuthError(error));
      setPending(false);
      return;
    }
    router.replace(next);
    router.refresh();
  };

  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to open your designs on any device."
      footer={
        <>
          New to YUME?{" "}
          <Link
            href={`/signup${next === AFTER_SIGN_IN_PATH ? "" : `?next=${encodeURIComponent(next)}`}`}
            className="font-medium text-plum underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <FormAlert tone="error">{formError}</FormAlert>}
        <FormField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoFocus
          error={errors.email}
        />
        <FormField
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password}
          labelAction={
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          }
        />
        <Button type="submit" className="mt-2 h-10" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthCard>
  );
}
