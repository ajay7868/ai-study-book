const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const isConfigValid =
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId;

let authPromise = null;

// Firebase SDK is ~100 kB gzip, so it is only fetched when phone login actually needs it.
// Resolves to null when Firebase is unconfigured or fails to load (callers fall back to Twilio).
export function getFirebaseAuth() {
  if (!isConfigValid) return Promise.resolve(null);

  if (!authPromise) {
    authPromise = Promise.all([import('firebase/app'), import('firebase/auth')])
      .then(([{ initializeApp, getApps }, { getAuth }]) => {
        const app = getApps()[0] || initializeApp(firebaseConfig);
        return getAuth(app);
      })
      .catch((error) => {
        console.warn('Firebase initialization failed:', error.message);
        authPromise = null;
        return null;
      });
  }
  return authPromise;
}
