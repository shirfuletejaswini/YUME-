"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { describeAuthError } from "../auth-errors";
import { type FieldErrors, forgotPasswordSchema, validateForm } from "../validation";
import { AuthCard, FormAlert, FormField, readForm } from "./auth-form-parts";

export function ForgotPasswordForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { data, errors: invalid } = validateForm(
      forgotPasswordSchema,
      readForm(event.currentTarget),
    );
    setErrors(invalid ?? {});
    setFormError(null);
    if (!data) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setPending(true);
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", "/reset-password");
    const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
      redirectTo: callback.toString(),
    });
    setPending(false);
    if (error) {
      setFormError(describeAuthError(error));
      return;
    }
    setSent(true);
  };

  return (
    <AuthCard
      title="Reset your password"
      description="Enter the email you signed up with and we'll send you a link to choose a new password."
      footer={
        <Link
          href="/login"
          className="font-medium text-plum underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <FormAlert tone="success">
          If an account uses that email, a reset link is on its way. Open it on this
          device.
        </FormAlert>
      ) : (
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
          <Button type="submit" className="mt-2 h-10" disabled={pending}>
            {pending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
