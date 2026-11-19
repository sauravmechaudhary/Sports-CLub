import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { getToken, onUnauthorized, setToken } from "@/api/client";
import { authApi } from "@/api/endpoints";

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
    status: getToken() ? "loading" : "ready",
    user: null,
    sessionExpired: false,
    logoutRedirect: null,
  });

  useEffect(() => {
    if (!getToken()) return;
    authApi.me().then(
      (user) =>
        setState({
          status: "ready",
          user,
          sessionExpired: false,
          logoutRedirect: null,
        }),
      () =>
        setState({
          status: "ready",
          user: null,
          sessionExpired: false,
          logoutRedirect: null,
        }),
    );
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
    const { token, user } = await authApi.login(credentials);
    setToken(token);
    setState({
      status: "ready",
      user,
      sessionExpired: false,
      logoutRedirect: null,
    });
    return user;
  }, []);

  /**
   * Forgets the login in this browser and goes to `redirectTo`.
   * skipApi: the API already ended the session (e.g. after a password change).
   */
  const logout = useCallback(
    async ({ skipApi = false, redirectTo = "/login" } = {}) => {
      if (!skipApi) {
        try {
          await authApi.logout();
        } catch {
          // Logging out locally is what matters; the token expires on the server anyway.
        }
      }
      setToken(null);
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
