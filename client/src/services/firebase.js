/**
 * Lazy-Loaded Firebase Client Initialization & Google Authentication Service
 * Loads the ~156KB Firebase SDK only when Google OAuth is actually triggered,
 * keeping initial public website loads fast and avoiding unconsented third-party analytics pings.
 */

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

let app = null;
let auth = null;
let googleProvider = null;

async function ensureFirebaseAuth() {
  if (!firebaseConfig.apiKey) return null;
  if (auth && googleProvider) return { app, auth, googleProvider };

  const [{ initializeApp, getApps }, { getAuth, GoogleAuthProvider }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);

  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  return { app, auth, googleProvider };
}

/**
 * Genuine Google Sign-In with automatic popup and fallback to redirect
 */
export const signInWithGoogleAuth = async () => {
  const ctx = await ensureFirebaseAuth();
  if (!ctx?.auth || !ctx?.googleProvider) {
    throw new Error('Google Authentication service is currently unconfigured. Please contact administration.');
  }

  const { signInWithPopup, signInWithRedirect } = await import('firebase/auth');

  try {
    const result = await signInWithPopup(ctx.auth, ctx.googleProvider);
    const user = result.user;
    const idToken = await user.getIdToken();
    return {
      email: user.email,
      name: user.displayName || user.email.split('@')[0],
      photoUrl: user.photoURL,
      idToken,
    };
  } catch (err) {
    if (err.code === 'auth/popup-blocked') {
      await signInWithRedirect(ctx.auth, ctx.googleProvider);
      return null;
    }
    if (err.code === 'auth/popup-closed-by-user') {
      throw new Error('Google sign-in was cancelled before completion.');
    }
    if (err.code === 'auth/unauthorized-domain') {
      throw new Error('Domain not authorized in Firebase Console. Please add your current domain in Firebase Auth Settings.');
    }
    throw new Error(err.message || 'Google sign-in failed. Please try again.');
  }
};

/**
 * Check for pending redirect result when on Login page
 */
export const checkGoogleRedirectResult = async () => {
  try {
    const ctx = await ensureFirebaseAuth();
    if (!ctx?.auth) return null;
    const { getRedirectResult } = await import('firebase/auth');
    const result = await getRedirectResult(ctx.auth);
    if (result && result.user) {
      const idToken = await result.user.getIdToken();
      return {
        email: result.user.email,
        name: result.user.displayName || result.user.email.split('@')[0],
        photoUrl: result.user.photoURL,
        idToken,
      };
    }
  } catch (err) {
    console.warn('Error checking redirect auth result:', err.message);
  }
  return null;
};

export { firebaseConfig };
export default { signInWithGoogleAuth, checkGoogleRedirectResult, firebaseConfig };
