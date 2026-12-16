/** Pages that need a signed-in user. */
const ACCOUNT_PATHS = ["/dashboard", "/settings"];

/** Pages for signed-out visitors only (signing in, signing up, password help). */
const GUEST_ONLY_PATHS = ["/login", "/signup", "/forgot-password"];

function matches(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function isAccountPath(pathname: string): boolean {
  return matches(pathname, ACCOUNT_PATHS);
}

export function isGuestOnlyPath(pathname: string): boolean {
  return matches(pathname, GUEST_ONLY_PATHS);
}

/** Where people land after signing in. */
export const AFTER_SIGN_IN_PATH = "/dashboard";
