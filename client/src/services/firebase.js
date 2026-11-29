/**
 * Firebase Client Initialization & Authentication Service
 * Credentials are read safely from Vite environment variables (VITE_FIREBASE_*).
 */

import { initializeApp, getApps } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
} from 'firebase/auth';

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
let analytics = null;
let auth = null;
let googleProvider = null;

// Initialize Firebase only if API key is provided
if (firebaseConfig.apiKey) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

    // Initialize Auth & Google Provider
    try {
      auth = getAuth(app);
      googleProvider = new GoogleAuthProvider();
      googleProvider.setCustomParameters({
        prompt: 'select_account',
      });
    } catch (authErr) {
      console.warn('Firebase Auth initialization warning:', authErr.message);
    }

    // Initialize analytics in browser environments where supported
    if (typeof window !== 'undefined') {
      isSupported()
        .then((supported) => {
          if (supported && app) {
            analytics = getAnalytics(app);
          }
        })
        .catch(() => {
          // Analytics optional or blocked by ad-blocker
        });
    }
  } catch (err) {
    console.warn('Firebase initialization warning:', err.message);
  }
}

/**
 * Genuine Google Sign-In with automatic popup and fallback to redirect
 */
export const signInWithGoogleAuth = async () => {
  if (!auth || !googleProvider) {
    throw new Error('Google Authentication service is currently unconfigured. Please contact administration.');
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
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
      // Fallback to full page redirect if browser blocks popups
      await signInWithRedirect(auth, googleProvider);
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
 * Check for pending redirect result on page load
 */
export const checkGoogleRedirectResult = async () => {
  if (!auth) return null;
  try {
    const result = await getRedirectResult(auth);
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

export { app, analytics, auth, googleProvider, firebaseConfig };
export default app;
