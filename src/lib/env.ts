import { z } from "zod";

/**
 * Public (browser-safe) environment configuration.
 *
 * Supabase is optional at runtime: when it is not configured the app runs in
 * guest mode with local (IndexedDB) saving only. Values are read with literal
 * `process.env.NEXT_PUBLIC_*` access so Next.js can inline them in the client
 * bundle.
 */
const supabaseEnvSchema = z.object({
  url: z.url({ protocol: /^https?$/ }),
  publishableKey: z.string().trim().min(20),
});

export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>;

type RawSupabaseEnv = {
  url: string | undefined;
  publishableKey: string | undefined;
};

/**
 * Validates raw Supabase settings. Returns `null` when Supabase is simply not
 * configured (both values empty) and throws when it is half-configured or
 * malformed, so misconfiguration fails loudly instead of silently.
 */
export function parseSupabaseEnv(raw: RawSupabaseEnv): SupabaseEnv | null {
  const url = raw.url?.trim() || undefined;
  const publishableKey = raw.publishableKey?.trim() || undefined;

  if (!url && !publishableKey) return null;

  const result = supabaseEnvSchema.safeParse({ url, publishableKey });
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(
      `Invalid Supabase configuration (${fields}). Set both NEXT_PUBLIC_SUPABASE_URL ` +
        "and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local, or leave both empty " +
        "to run in guest mode. See docs/SETUP.md.",
    );
  }
  return result.data;
}

export function getSupabaseEnv(): SupabaseEnv | null {
  return parseSupabaseEnv({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}
