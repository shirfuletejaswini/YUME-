"use client";

import type { User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
}

export type AuthState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: AuthUser }
  /** Supabase isn't configured: guest mode only. */
  | { status: "unavailable" };

const LOADING: AuthState = { status: "loading" };

let state: AuthState = LOADING;
let started = false;
const listeners = new Set<() => void>();

function toAuthUser(user: User): AuthUser {
  const name = user.user_metadata?.display_name;
  return {
    id: user.id,
    email: user.email ?? "",
    displayName: typeof name === "string" && name.trim() ? name.trim() : null,
  };
}

function setState(next: AuthState) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** One app-wide subscription to Supabase auth events, started on first use. */
function start() {
  if (started) return;
  started = true;
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    setState({ status: "unavailable" });
    return;
  }
  // Fires INITIAL_SESSION right away, then on every sign-in, sign-out,
  // token refresh and profile change (also from other tabs).
  supabase.auth.onAuthStateChange((_event, session) => {
    setState(
      session?.user
        ? { status: "signed-in", user: toAuthUser(session.user) }
        : { status: "signed-out" },
    );
  });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Who is signed in, for showing the right UI. Data access never relies on
 * this: the database checks every request with Row Level Security.
 */
export function useAuth(): AuthState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}

/** The verified id of the signed-in user, or null for guests. */
export async function getSignedInUserId(): Promise<string | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  if (error) {
    console.error("Could not read the session", error);
    return null;
  }
  return data?.claims?.sub ?? null;
}

/** The label to show for a user: their name, else their email. */
export function userLabel(user: AuthUser): string {
  return user.displayName ?? user.email;
}
