import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ApiError,
  getToken,
  onUnauthorized,
  clearLocalSession,
  setToken,
  USE_MOCK,
  request,
} from "@/api/client";

import { authApi } from "@/api/endpoints";
import { supabase } from "@/lib/supabase";

const AuthContext = createContext(null);

/**
 * Knows who is logged in. On start it asks the API for the current user (if a token is
 * saved); afterwards login() and logout() keep it up to date.
 *
 * user: { id, firstName, lastName, email, role } or null
 * status: "loading" until the first check is done, then "ready"
 * sessionExpired: true when the API rejected the token (shown on the login page)
 * logoutRedirect: where to go after logout(), read by <RequireAuth>
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({
    status: USE_MOCK ? (getToken() ? "loading" : "ready") : "loading",
    user: null,
    sessionExpired: false,
    logoutRedirect: null,
  });

  useEffect(() => {
  let mounted = true;

  async function restoreSession() {
    try {
      if (USE_MOCK) {
        if (!getToken()) return;

        const user = await authApi.me();

        if (mounted) {
          setState({
            status: "ready",
            user,
            sessionExpired: false,
            logoutRedirect: null,
          });
        }

        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        if (mounted) {
          setState((s) => ({ ...s, status: "ready" }));
        }
        return;
      }

      const user = await request("GET", "/auth/me");

      if (mounted) {
        setState({
          status: "ready",
          user,
          sessionExpired: false,
          logoutRedirect: null,
        });
      }
        } catch (error) {
      // Authentication or account access could not be verified.
      // Keep their Supabase session so they can complete password setup.
      if (mounted) {
        setState({
          status: "ready",
          user: null,
          sessionExpired: false,
          logoutRedirect: null,
        });
      }
    }
  }

  restoreSession();

  return () => {
    mounted = false;
  };
}, []);

  // Any request answered with 401 (e.g. the password was changed on another device).
  useEffect(
    () =>
      onUnauthorized(() =>
        setState((s) => ({
          status: "ready",
          user: null,
          sessionExpired: Boolean(s.user),
          logoutRedirect: null,
        })),
      ),
    [],
  );

  const login = useCallback(async (credentials) => {
  if (USE_MOCK) {
    const { token, user } = await authApi.login(credentials);
    setToken(token);

    setState({
      status: "ready",
      user,
      sessionExpired: false,
      logoutRedirect: null,
    });

    return user;
  }

  const { error } = await supabase.auth.signInWithPassword(credentials);

  if (error) {
    if (error.code === "invalid_credentials") {
      throw new ApiError(401, {
        error: "invalidCredentials"
      });
    }
    throw error;
  }

  try {
    const user = await request("GET", "/auth/me");

    setState({
      status: "ready",
      user,
      sessionExpired: false,
      logoutRedirect: null,
    });

    return user;
  } catch (error) {
    await clearLocalSession();
    throw error;
  }
}, []);

  /**
   * Forgets the login in this browser and goes to `redirectTo`.
   * skipApi: the API already ended the session (e.g. after a password change).
   */
  const logout = useCallback(
  async ({ skipApi = false, redirectTo = "/login" } = {}) => {
    if (USE_MOCK) {
      if (!skipApi) {
        try {
          await authApi.logout();
        } catch {
          // Local logout still proceeds.
        }
      }

      setToken(null);
    } else {
      await clearLocalSession();
    }

    setState({
      status: "ready",
      user: null,
      sessionExpired: false,
      logoutRedirect: redirectTo,
    });
  },
  [],
);

  const value = useMemo(
    () => ({ ...state, login, logout }),
    [state, login, logout],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  return useContext(AuthContext);
}
