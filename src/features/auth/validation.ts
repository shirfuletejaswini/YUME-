import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt, which Supabase Auth uses, only reads the first 72 bytes. */
export const PASSWORD_MAX_LENGTH = 72;
export const DISPLAY_NAME_MAX_LENGTH = 60;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address")
  .pipe(z.email("Enter a valid email address"));

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters`);

export const displayNameSchema = z
  .string()
  .trim()
  .max(DISPLAY_NAME_MAX_LENGTH, `Keep it under ${DISPLAY_NAME_MAX_LENGTH} characters`);

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;

/** The portfolio address: lowercase letters, numbers and underscores. Optional. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    (value) =>
      value === "" ||
      (value.length >= USERNAME_MIN_LENGTH && value.length <= USERNAME_MAX_LENGTH),
    `Use ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} characters`,
  )
  .refine(
    (value) => /^[a-z0-9_]*$/.test(value),
    "Use only letters, numbers and underscores",
  );

export const profileSchema = z.object({
  displayName: displayNameSchema,
  username: usernameSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

export const signUpSchema = z.object({
  displayName: displayNameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((value) => value.password === value.confirm, {
    path: ["confirm"],
    message: "The passwords don't match",
  });

export type FieldErrors = Partial<Record<string, string>>;

/** Validates form values, returning the data or the first message per field. */
export function validateForm<T>(
  schema: z.ZodType<T>,
  values: unknown,
): { data: T; errors: null } | { data: null; errors: FieldErrors } {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, errors: null };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return { data: null, errors };
}

/**
 * A same-site path to continue to after signing in, or the fallback. Rejects
 * absolute and protocol-relative URLs so links can't redirect off-site.
 */
export function safeNextPath(value: string | null | undefined, fallback: string): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
