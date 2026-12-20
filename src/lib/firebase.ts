// Firebase structure placeholder.
// Add Firebase SDK initialization here when real auth and Firestore are enabled.

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
};

export function getFirebaseStatus() {
  return firebaseConfig.projectId ? "configured" : "not-configured";
}
