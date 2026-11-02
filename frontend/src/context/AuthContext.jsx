// Keeps track of who is logged in. Use it in any component:
//   const { user, login, logout } = useAuth();
// user = { id, name, email, role: 'member'|'instructor'|'admin', level, ... } or null
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, signOut,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { auth, providers, DEV_AUTH } from '../lib/firebase.js';
import { api, DEV_EMAIL_KEY } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null); // e.g. { code: 'account_out' }

  // Ask our backend who we are.
  const loadMe = useCallback(async () => {
    try {
      setUser(await api('/me'));
      setAuthError(null);
    } catch (err) {
      setUser(null);
      setAuthError(err);
      if (DEV_AUTH) localStorage.removeItem(DEV_EMAIL_KEY);
      else if (auth.currentUser) await signOut(auth);
    }
  }, []);

  useEffect(() => {
    if (DEV_AUTH) {
      if (localStorage.getItem(DEV_EMAIL_KEY)) loadMe().finally(() => setLoading(false));
      else setLoading(false);
      return undefined;
    }
    // Firebase tells us when someone logs in or out.
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) await loadMe();
      else setUser(null);
      setLoading(false);
    });
  }, [loadMe]);

  async function login(email, password) {
    setAuthError(null);
    if (DEV_AUTH) {
      localStorage.setItem(DEV_EMAIL_KEY, email.trim().toLowerCase());
      return loadMe();
    }
    await signInWithEmailAndPassword(auth, email, password); // onAuthStateChanged loads the user
  }

  async function signup(name, email, password) {
    setAuthError(null);
    if (DEV_AUTH) {
      await api('/dev/signup', { method: 'POST', body: { name, email } });
      localStorage.setItem(DEV_EMAIL_KEY, email.trim().toLowerCase());
      return loadMe();
    }
    await createUserWithEmailAndPassword(auth, email, password);
    await api('/me', { method: 'PATCH', body: { name } }); // save the real name
    return loadMe();
  }

  async function loginWith(providerName) {
    if (DEV_AUTH) {
      const err = new Error('social_dev');
      err.code = 'social_dev';
      throw err;
    }
    await signInWithPopup(auth, providers[providerName]);
  }

  // "Forgot password?": Firebase emails the person a link to choose a new password.
  async function resetPassword(email) {
    if (DEV_AUTH) {
      const err = new Error('social_dev');
      err.code = 'social_dev';
      throw err;
    }
    await sendPasswordResetEmail(auth, email);
  }

  async function logout() {
    if (DEV_AUTH) localStorage.removeItem(DEV_EMAIL_KEY);
    else await signOut(auth);
    setUser(null);
  }

  const value = { user, loading, authError, login, signup, loginWith, resetPassword, logout, refresh: loadMe };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
