import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseEnv } from "@/lib/env";

let browserClient: SupabaseClient | null = null;

/**
 * Supabase client for Client Components. Returns `null` when Supabase is not
 * configured, so callers fall back to guest (local-only) behaviour.
 * The instance is shared across the browser session.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env) return null;

  browserClient ??= createBrowserClient(env.url, env.publishableKey);
  return browserClient;
}
