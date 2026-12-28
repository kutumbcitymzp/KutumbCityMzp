const SESSION_KEY = "gis-portal-admin";

/** Demo login for local development without Firebase keys. Never works in a production build. */
export function attemptLogin(email: string, password: string): boolean {
  if (process.env.NODE_ENV === "production") return false;
  const ok = email.trim().length > 0 && password.trim().length > 0;
  if (ok && typeof window !== "undefined") {
    window.sessionStorage.setItem(SESSION_KEY, "true");
  }
  return ok;
}

export function logout() {
  if (typeof window !== "undefined") window.sessionStorage.removeItem(SESSION_KEY);
}

export function hasAdminSession(): boolean {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return false;
  return window.sessionStorage.getItem(SESSION_KEY) === "true";
}
