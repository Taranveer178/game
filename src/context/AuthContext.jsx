import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../services/firebase';
import * as store from '../services/platformStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const refreshUser = useCallback(async () => {
    const u = await store.getCurrentUser();
    setUser(u);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isFirebaseConfigured) {
      let unsubscribeProfile = null;
      const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
        if (unsubscribeProfile) unsubscribeProfile();
        if (!fbUser) {
          setUser(null);
          setAuthError('');
          setLoading(false);
          return;
        }

        if (fbUser.isAnonymous) {
          setUser(store.getGuestUser(fbUser.uid));
          setAuthError('');
          setLoading(false);
          return;
        }

        unsubscribeProfile = onSnapshot(
          doc(db, 'users', fbUser.uid),
          (profileSnapshot) => {
            if (!profileSnapshot.exists()) {
              setUser(null);
              setAuthError('Your account profile was not found in Firestore.');
            } else {
              setUser({ id: profileSnapshot.id, ...profileSnapshot.data() });
              setAuthError('');
            }
            setLoading(false);
          },
          (error) => {
            console.error('Unable to load the signed-in user profile:', error);
            setUser(null);
            setAuthError(
              error.code === 'permission-denied'
                ? 'Firestore denied access to your profile. Publish firestore.rules to the Firebase project configured in the app, then sign in again.'
                : error.message || 'Unable to load your account profile'
            );
            setLoading(false);
          }
        );
      });
      return () => {
        unsubscribeAuth();
        if (unsubscribeProfile) unsubscribeProfile();
      };
    } else {
      refreshUser();
    }
  }, [refreshUser]);

  const login = async (email, password) => {
    const u = await store.loginUser({ email, password });
    setUser(u);
    setAuthError('');
    return u;
  };

  const register = async (payload) => {
    const result = await store.registerUser(payload);
    setUser(result.user);
    setAuthError('');
    return result;
  };

  const instantTestPlay = async (asAdmin = false) => {
    const u = await store.loginInstantTestPlayer(asAdmin);
    setUser(u);
    return u;
  };

  const googleLogin = async (referralCode) => {
    const result = await store.loginWithGoogle(referralCode);
    setUser(result.user);
    setAuthError('');
    return result;
  };

  const startGuestSession = async (username) => {
    const guest = await store.beginGuestSession(username);
    setUser(guest);
    setAuthError('');
    return guest;
  };

  const logout = async () => {
    await store.logoutUser();
    setUser(null);
  };

  const patchUser = (partial) => {
    setUser((prev) => (prev ? { ...prev, ...partial } : prev));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        isFirebaseLive: isFirebaseConfigured,
        login,
        register,
        instantTestPlay,
        googleLogin,
        startGuestSession,
        logout,
        refreshUser,
        patchUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
