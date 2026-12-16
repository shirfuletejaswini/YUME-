"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Signs out on this device. Designs in the account stay in the account. */
export async function signOut(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("Sign-out failed", error);
}
