import { Link, useSearchParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";

import { auditApi } from "@/api/endpoints";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { Pagination } from "@/components/ui/Pagination";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";

/** Where to find the changed thing, for entity types that have an admin page. */
function entityHref(entityType, entityId) {
  if (!entityId) return null;
  if (entityType === "User") return `/admin/people/${entityId}`;
  if (entityType === "ClassGroup") return `/admin/groups/${entityId}`;
  if (entityType === "ClassSession") return `/admin/sessions/${entityId}`;
  return null;
}

export function AuditLogPage() {
  const t = useTranslations("Admin.audit");
  const format = useFormatter();
  usePageTitle(t("title"));
  const [searchParams] = useSearchParams();
  const page = Math.max(
    1,
    Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
  );
  const {
    data: log,
    error,
    reload,
  } = useApi(() => auditApi.list(page), [page]);

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      {!log ? (
        <PageStatus error={error} onRetry={reload} />
      ) : log.items.length === 0 ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {log.items.map((entry) => {
            const href = entityHref(entry.entityType, entry.entityId);
            return (
              <li key={entry.id} className="flex flex-col gap-1 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <code className="font-mono text-sm font-semibold">
                    {entry.action}
                  </code>
                  <time
                    dateTime={entry.createdAt}
                    className="text-sm text-neutral-600"
                  >
                    {format.dateTime(new Date(entry.createdAt), "dateTime")}
                  </time>
                </div>
                <p className="text-sm text-neutral-700">
                  {t("who")}:{" "}
                  {entry.actor ? fullName(entry.actor) : t("system")} ·{" "}
                  {t("target")}:{" "}
                  {href ? (
                    <Link to={href} className="text-brand-700 underline">
                      {entry.entityType}
                    </Link>
                  ) : (
                    entry.entityType
                  )}
                </p>
                {entry.details != null && (
                  <details className="text-sm">
                    <summary className="cursor-pointer py-1 text-neutral-600">
                      {t("details")}
                    </summary>
                    <pre className="mt-1 overflow-x-auto rounded bg-neutral-100 p-2 text-xs">
                      {JSON.stringify(entry.details, null, 2)}
                    </pre>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {log && (
        <Pagination
          page={log.page}
          pageCount={log.pageCount}
          basePath="/admin/audit-log"
          params={{}}
        />
      )}
    </>
  );
}
