"use client";

import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { describeAuthError } from "../auth-errors";
import {
  type FieldErrors,
  newPasswordSchema,
  PASSWORD_MIN_LENGTH,
  validateForm,
} from "../validation";
import { FormAlert, FormField, readForm } from "./auth-form-parts";

/**
 * Sets a new password for the signed-in user. Used after a reset link and on
 * the settings page.
 */
export function NewPasswordForm({
  submitLabel,
  onDone,
}: {
  submitLabel: string;
  onDone: () => void;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const { data, errors: invalid } = validateForm(newPasswordSchema, readForm(form));
    setErrors(invalid ?? {});
    setFormError(null);
    if (!data) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setPending(true);
    const { error } = await supabase.auth.updateUser({ password: data.password });
    setPending(false);
    if (error) {
      setFormError(describeAuthError(error));
      return;
    }
    form.reset();
    onDone();
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      <FormField
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        error={errors.password}
      />
      <FormField
        name="confirm"
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        error={errors.confirm}
      />
      <Button type="submit" className="mt-2 h-10 self-start" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
