const AUTH_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password"];

/** Returns the value only when it is a safe internal path; otherwise null. */
export function getSafeRedirect(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("://")) return null;
  const isAuthPath = AUTH_PATHS.some(
    (p) => value === p || value.startsWith(p + "/") || value.startsWith(p + "?") || value.startsWith(p + "#"),
  );
  return isAuthPath ? null : value;
}

/** Path used as the return address for external auth flows (Google, email confirmation). */
export function loginReturnPath(redirect: string | null): string {
  return redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "";
}
