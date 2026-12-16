"use client";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { profileSchema } from "./validation";

const USER_BUCKETS = ["uploads", "thumbnails"] as const;
const LIST_PAGE = 1000;

function requireClient(): SupabaseClient {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Accounts aren't available");
  return supabase;
}

export interface Profile {
  displayName: string;
  /** "" when the user hasn't picked one. */
  username: string;
}

/** Postgres "unique_violation". */
const DUPLICATE_KEY = "23505";

export class UsernameTakenError extends Error {
  constructor() {
    super("That username is taken");
    this.name = "UsernameTakenError";
  }
}

export async function loadProfile(userId: string): Promise<Profile> {
  const { data, error } = await requireClient()
    .from("profiles")
    .select("display_name, username")
    .eq("id", userId)
    .maybeSingle<{ display_name: string | null; username: string | null }>();
  if (error) throw error;
  return { displayName: data?.display_name ?? "", username: data?.username ?? "" };
}

/**
 * Saves the profile, and the display name to the session's user data too so
 * menus update straight away.
 */
export async function saveProfile(userId: string, values: Profile): Promise<Profile> {
  const profile = profileSchema.parse(values);
  const supabase = requireClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: profile.displayName || null,
      username: profile.username || null,
    })
    .eq("id", userId);
  if (error) {
    if (error.code === DUPLICATE_KEY) throw new UsernameTakenError();
    throw error;
  }
  const { error: userError } = await supabase.auth.updateUser({
    data: { display_name: profile.displayName || null },
  });
  if (userError) throw userError;
  return profile;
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
