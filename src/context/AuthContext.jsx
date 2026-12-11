import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';
import * as store from '../services/platformStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const u = await store.getCurrentUser();
    setUser(u);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isFirebaseConfigured) {
      const unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (fbUser) {
          const profile = await store.getCurrentUser();
          setUser(profile);
        } else {
          setUser(null);
        }
        setLoading(false);
      });
      return () => unsub();
    } else {
      refreshUser();
    }
  }, [refreshUser]);

  const login = async (email, password) => {
    const u = await store.loginUser({ email, password });
    setUser(u);
    return u;
  };

  const register = async (payload) => {
    const u = await store.registerUser(payload);
    setUser(u);
    return u;
  };

  const instantTestPlay = async (asAdmin = false) => {
    const u = await store.loginInstantTestPlayer(asAdmin);
    setUser(u);
    return u;
  };

  const googleLogin = async () => {
    const u = await store.loginWithGoogle();
    setUser(u);
    return u;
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
        isFirebaseLive: isFirebaseConfigured,
        login,
        register,
        instantTestPlay,
        googleLogin,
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
