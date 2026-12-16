import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { getSupabaseEnv } from "@/lib/env";

export interface SessionResult {
  /** The response to continue with; carries any refreshed auth cookies. */
  response: NextResponse;
  /** The signed-in user's id, or null for guests. */
  userId: string | null;
}

/**
 * Refreshes the Supabase session for this request (rotating cookies when the
 * access token has expired) and reports who is signed in. The token is
 * verified with `getClaims`, so the id can be trusted for routing decisions.
 */
export async function updateSession(request: NextRequest): Promise<SessionResult> {
  let response = NextResponse.next({ request });
  const env = getSupabaseEnv();
  if (!env) return { response, userId: null };

  const supabase = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Nothing may run between creating the client and this call: it is what
  // refreshes the session.
  const { data } = await supabase.auth.getClaims();
  return { response, userId: data?.claims?.sub ?? null };
}

/** A redirect that keeps the refreshed auth cookies from `from`. */
export function redirectWithSession(from: NextResponse, url: URL): NextResponse<unknown> {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  const cacheControl = from.headers.get("cache-control");
  if (cacheControl) redirect.headers.set("cache-control", cacheControl);
  return redirect;
}
