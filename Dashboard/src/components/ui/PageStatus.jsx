import { ErrorMessage, Forbidden, NotFound } from "./MessagePage";
import { PageLoading } from "./PageLoading";

/**
 * What a page shows before its data is there: a loading placeholder, or the right
 * message when loading failed (403 → no access, 404 → not found, else an error).
 *
 *   const { data, error, reload } = useApi(...);
 *   if (!data) return <PageStatus error={error} onRetry={reload} />;
 */
export function PageStatus({ error, onRetry }) {
  if (!error) return <PageLoading />;
  if (error.status === 403) return <Forbidden />;
  if (error.status === 404) return <NotFound />;
  // 401: the auth context is already sending the user to the login page.
  if (error.status === 401) return <PageLoading />;
  return <ErrorMessage network={error.status === 0} onRetry={onRetry} />;
}
