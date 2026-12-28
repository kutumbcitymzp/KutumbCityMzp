import { getApps, initializeApp } from "firebase/app";
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth, type Auth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

export function isFirebaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
}

function app() {
  return (
    getApps()[0] ??
    initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    })
  );
}

export const firestore = () => getFirestore(app());

let auth: Auth | null = null;

/**
 * Email and password only. getAuth() would also set up popup sign-in, which loads Google scripts
 * and an iframe on phones for a feature this site doesn't use.
 */
export function firebaseAuth(): Auth {
  auth ??= initializeAuth(app(), { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  return auth;
}
