import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDbVhZ9aBoV2ebCwSIPpWWGqKjfrMNnQY4',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'game-f5a21.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'game-f5a21',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'game-f5a21.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '90519709591',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:90519709591:web:81b6be96448a93a36606d2',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain
);

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export const googleProvider = app ? new GoogleAuthProvider() : null;
export const functions = app ? getFunctions(app) : null;
export { app };
