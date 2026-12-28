import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { firebaseAuth, firestore, isFirebaseConfigured } from "@/lib/firebaseApp";
import { attemptLogin, hasAdminSession, logout as mockLogout } from "./mockAuth";

/** True when logins are checked by Firebase; false in demo mode (no Firebase keys). */
export const usingRealAuth = isFirebaseConfigured();

/** Must match isAdmin() in firestore.rules: the `admin` claim or a record at /admins/{uid}. */
async function userIsAdmin(user: User): Promise<boolean> {
  try {
    const token = await user.getIdTokenResult();
    if (token.claims.admin === true) return true;
    return (await getDoc(doc(firestore(), "admins", user.uid))).exists();
  } catch {
    return false; // offline, rules not published yet, or access refused
  }
}

const LOGIN_ERRORS: Record<string, string> = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/invalid-email": "That email address isn't valid.",
  "auth/user-disabled": "This account has been turned off.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/operation-not-allowed": "Email/Password sign-in isn't turned on in the Firebase console.",
  "auth/configuration-not-found": "Authentication isn't turned on in the Firebase console.",
  "auth/network-request-failed": "Network problem. Check your connection and try again.",
};

/** Returns an error message, or null when logged in as an admin. */
export async function login(email: string, password: string): Promise<string | null> {
  if (!usingRealAuth) return attemptLogin(email, password) ? null : "Login isn't available right now.";
  try {
    const { user } = await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
    if (await userIsAdmin(user)) return null;
    await signOut(firebaseAuth());
    return "This account doesn't have admin access.";
  } catch (err) {
    const code = (err as { code?: string }).code ?? "";
    return LOGIN_ERRORS[code] ?? `Could not log in (${code || "unknown error"}).`;
  }
}

export async function logout(): Promise<void> {
  if (usingRealAuth) await signOut(firebaseAuth());
  else mockLogout();
}

/** Calls back with the current admin state, now and on every sign-in or sign-out. */
export function watchAdmin(callback: (isAdmin: boolean) => void): () => void {
  if (!usingRealAuth) {
    callback(hasAdminSession());
    return () => {};
  }
  // The admin check takes time, so a slow answer must not overwrite a newer sign-in or sign-out.
  let latest = 0;
  return onAuthStateChanged(firebaseAuth(), async (user) => {
    const check = ++latest;
    const isAdmin = user ? await userIsAdmin(user) : false;
    if (check === latest) callback(isAdmin);
  });
}
