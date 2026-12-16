/** The parts of a Supabase Auth error that decide what to tell the user. */
export interface AuthErrorLike {
  code?: string;
  status?: number;
  message?: string;
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Check them and try again.",
  email_not_confirmed:
    "Confirm your email address first. Check your inbox for the link we sent.",
  user_already_exists: "An account with this email already exists. Sign in instead.",
  email_exists: "An account with this email already exists. Sign in instead.",
  weak_password: "Choose a stronger password: longer, and not a common one.",
  same_password: "Your new password must be different from the current one.",
  over_email_send_rate_limit:
    "Too many emails were sent. Wait a few minutes, then try again.",
  over_request_rate_limit: "Too many attempts. Wait a minute, then try again.",
  signup_disabled: "New sign-ups are turned off right now.",
  session_not_found: "Your session has ended. Sign in again.",
  reauthentication_needed: "For your security, sign in again before changing this.",
};

/** A friendly message for an auth failure; never shows raw server text. */
export function describeAuthError(error: AuthErrorLike | null | undefined): string {
  if (error?.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error?.status === 429) return MESSAGES.over_request_rate_limit;
  if (error?.message?.toLowerCase().includes("fetch")) {
    return "YUME couldn't reach the server. Check your connection and try again.";
  }
  return "Something went wrong. Please try again.";
}
