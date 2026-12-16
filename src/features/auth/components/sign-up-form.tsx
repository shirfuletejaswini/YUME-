"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { describeAuthError } from "../auth-errors";
import { AFTER_SIGN_IN_PATH } from "../routes";
import {
  type FieldErrors,
  PASSWORD_MIN_LENGTH,
  safeNextPath,
  signUpSchema,
  validateForm,
} from "../validation";
import { AuthCard, FormAlert, FormField, readForm } from "./auth-form-parts";

export function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"), AFTER_SIGN_IN_PATH);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { data, errors: invalid } = validateForm(
      signUpSchema,
      readForm(event.currentTarget),
    );
    setErrors(invalid ?? {});
    setFormError(null);
    if (!data) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setPending(true);
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", next);
    const { data: result, error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: data.displayName ? { display_name: data.displayName } : {},
        emailRedirectTo: callback.toString(),
      },
    });
    setPending(false);
    if (error) {
      setFormError(describeAuthError(error));
      return;
    }
    if (result.session) {
      // Email confirmation is off: the account is ready to use.
      router.replace(next);
      router.refresh();
      return;
    }
    setSentTo(data.email);
  };

  if (sentTo) {
    return (
      <AuthCard
        title="Check your inbox"
        footer={
          <Link
            href="/login"
            className="font-medium text-plum underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        }
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-plum-soft text-plum">
            <MailCheck className="size-6" />
          </span>
          <p className="text-sm text-muted-foreground">
            We sent a confirmation link to{" "}
            <span className="font-medium text-foreground">{sentTo}</span>. Open it to
            confirm your address, then sign in here.
          </p>
          <p className="text-xs text-muted-foreground">
            No email after a few minutes? Check your spam folder, or sign up again.
          </p>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      description="Save designs to your account and open them anywhere."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-plum underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <FormAlert tone="error">{formError}</FormAlert>}
        <FormField
          name="displayName"
          label="Name"
          autoComplete="name"
          autoFocus
          hint="Optional. Shown on your account."
          error={errors.displayName}
        />
        <FormField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email}
        />
        <FormField
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={errors.password}
        />
        <Button type="submit" className="mt-2 h-10" disabled={pending}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthCard>
  );
}
