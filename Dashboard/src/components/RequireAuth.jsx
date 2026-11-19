import { Navigate, Outlet, useLocation } from "react-router";

import { Forbidden } from "@/components/ui/MessagePage";
import { PageLoading } from "@/components/ui/PageLoading";
import { useAuth } from "@/context/AuthContext";

/**
 * Wraps routes that need a login: sends visitors to /login (and back here afterwards),
 * and shows "No access" when the user has none of the given `roles`.
 *
 * This only decides what the UI shows. The backend must check permissions on every
 * request itself (see API.md).
 */
export function RequireAuth({ roles, children }) {
  const { status, user, logoutRedirect } = useAuth();
  const location = useLocation();

  if (status === "loading") return <PageLoading />;
  if (!user && logoutRedirect) return <Navigate to={logoutRedirect} replace />;
  if (!user) {
    const callbackUrl = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?callbackUrl=${callbackUrl}`} replace />;
  }
  if (roles && !roles.includes(user.role)) return <Forbidden />;
  return children ?? <Outlet />;
}
