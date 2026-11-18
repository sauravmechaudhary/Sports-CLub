import { Link, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";

import { catalogApi, peopleApi } from "@/api/endpoints";
import { FilterForm } from "@/components/form/FilterForm";
import { SelectField, TextField } from "@/components/form/fields";
import { Badge, USER_STATUS_TONE } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { Pagination } from "@/components/ui/Pagination";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fullName } from "@/lib/names";
import { ROLES, USER_STATUSES, peopleFilterSchema } from "@/schemas/people";

export function PeoplePage() {
  const t = useTranslations("Admin.people");
  const tCommon = useTranslations("Common");
  const tRole = useTranslations("Roles");
  const tStatus = useTranslations("UserStatus");
  usePageTitle(t("title"));
  const [searchParams] = useSearchParams();
  const filters = peopleFilterSchema.parse(Object.fromEntries(searchParams));

  const disciplines = useApi(catalogApi.listDisciplines, []);
  const people = useApi(() => peopleApi.list(filters), [filters]);

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("intro")}
        actions={
          <LinkButton href="/admin/people/new" variant="primary">
            {t("add")}
          </LinkButton>
        }
      />

      {!disciplines.data ? (
        <PageStatus error={disciplines.error} onRetry={disciplines.reload} />
      ) : (
        <>
          <FilterForm className="mb-4 grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
            <TextField
              name="q"
              type="search"
              label={t("search")}
              placeholder={t("searchPlaceholder")}
              defaultValue={filters.q ?? ""}
            />
            <SelectField
              name="role"
              label={t("role")}
              placeholder={t("anyRole")}
              options={ROLES.map((role) => ({
                value: role,
                label: tRole(role),
              }))}
              defaultValue={filters.role ?? ""}
            />
            <SelectField
              name="status"
              label={t("status")}
              placeholder={t("anyStatus")}
              options={USER_STATUSES.map((status) => ({
                value: status,
                label: tStatus(status),
              }))}
              defaultValue={filters.status ?? ""}
            />
            <SelectField
              name="disciplineId"
              label={t("discipline")}
              placeholder={t("anyDiscipline")}
              options={disciplines.data.map((d) => ({
                value: d.id,
                label: d.name,
              }))}
              defaultValue={filters.disciplineId ?? ""}
            />
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit" variant="primary">
                {tCommon("apply")}
              </Button>
              <LinkButton href="/admin/people">{tCommon("clear")}</LinkButton>
            </div>
          </FilterForm>

          {people.data ? (
            <PeopleList result={people.data} filters={filters} />
          ) : (
            <PageStatus error={people.error} onRetry={people.reload} />
          )}
        </>
      )}
    </>
  );
}

function PeopleList({ result, filters }) {
  const t = useTranslations("Admin.people");
  const tRole = useTranslations("Roles");
  const tStatus = useTranslations("UserStatus");

  return (
    <>
      <p className="mb-2 text-sm text-neutral-700" role="status">
        {t("results", { count: result.total })}
      </p>

      {result.items.length === 0 ? (
        <EmptyState>{t("noResults")}</EmptyState>
      ) : (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {result.items.map((person) => (
            <li key={person.id}>
              <Link
                to={`/admin/people/${person.id}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-neutral-50"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{fullName(person)}</span>
                  <span className="block truncate text-sm text-neutral-600">
                    {person.email}
                  </span>
                </span>
                <span className="flex gap-2">
                  <Badge>{tRole(person.role)}</Badge>
                  <Badge tone={USER_STATUS_TONE[person.status]}>
                    {tStatus(person.status)}
                  </Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={result.page}
        pageCount={result.pageCount}
        basePath="/admin/people"
        params={{
          q: filters.q,
          role: filters.role,
          status: filters.status,
          disciplineId: filters.disciplineId,
        }}
      />
    </>
  );
}
