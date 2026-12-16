import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

import { AFTER_SIGN_IN_PATH } from "@/features/auth/routes";
import { safeNextPath } from "@/features/auth/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Where email links land: sign-up confirmation and password reset. Exchanges
 * the one-time code for a session (stored in cookies), then continues to
 * `next`. Expired or reused links go back to sign-in with an explanation.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"), AFTER_SIGN_IN_PATH);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const failed = () => NextResponse.redirect(new URL("/login?error=link", origin));

  const supabase = await createSupabaseServerClient();
  if (!supabase || searchParams.has("error")) return failed();

  let error: unknown = null;
  if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else if (tokenHash && type) {
    ({ error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash }));
  } else {
    return failed();
  }

  if (error) {
    console.error("Auth link could not be used", error);
    return failed();
  }
  return NextResponse.redirect(new URL(next, origin));
}
