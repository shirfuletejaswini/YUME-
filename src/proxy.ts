import type { NextRequest } from "next/server";

import { isAccountPath, isGuestOnlyPath } from "@/features/auth/routes";
import { redirectWithSession, updateSession } from "@/lib/supabase/proxy";

/**
 * Keeps the Supabase session fresh on every page request and sends people to
 * the right place: account pages need a session, sign-in pages don't make
 * sense with one. This is an optimistic check for navigation only; data is
 * protected by Row Level Security in the database.
 */
export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (!userId && isAccountPath(pathname)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return redirectWithSession(response, url);
  }
  if (userId && isGuestOnlyPath(pathname)) {
    return redirectWithSession(response, new URL("/dashboard", request.url));
  }
  return response;
}

export const config = {
  matcher: [
    // Pages only: skip Next.js internals, the auth callback and static files.
    "/((?!_next/static|_next/image|auth/callback|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
