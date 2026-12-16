"use client";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { displayNameSchema } from "./validation";

const USER_BUCKETS = ["uploads", "thumbnails"] as const;
const LIST_PAGE = 1000;

function requireClient(): SupabaseClient {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Accounts aren't available");
  return supabase;
}

/** The user's display name from their profile, or "" when not set. */
export async function loadDisplayName(userId: string): Promise<string> {
  const { data, error } = await requireClient()
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .maybeSingle<{ display_name: string | null }>();
  if (error) throw error;
  return data?.display_name ?? "";
}

/**
 * Saves the display name to the profile, and to the session's user data so
 * menus update straight away.
 */
export async function saveDisplayName(userId: string, value: string): Promise<string> {
  const displayName = displayNameSchema.parse(value);
  const supabase = requireClient();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName || null })
    .eq("id", userId);
  if (error) throw error;
  const { error: userError } = await supabase.auth.updateUser({
    data: { display_name: displayName || null },
  });
  if (userError) throw userError;
  return displayName;
}

/** Deletes every file in the user's folder of a storage bucket. */
async function emptyUserFolder(
  supabase: SupabaseClient,
  bucket: string,
  userId: string,
): Promise<void> {
  for (;;) {
    const { data, error } = await supabase.storage
      .from(bucket)
      .list(userId, { limit: LIST_PAGE });
    if (error) throw error;
    if (data.length === 0) return;
    const { error: removeError } = await supabase.storage
      .from(bucket)
      .remove(data.map((file) => `${userId}/${file.name}`));
    if (removeError) throw removeError;
  }
}

/**
 * Permanently deletes the account: uploaded images and thumbnails first (the
 * database can't remove storage files), then the user, which removes their
 * profile, designs and image records with it. Ends with signing out here.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const supabase = requireClient();
  for (const bucket of USER_BUCKETS) await emptyUserFolder(supabase, bucket, userId);
  const { error } = await supabase.rpc("delete_own_account");
  if (error) throw error;
  await supabase.auth.signOut({ scope: "local" });
}
