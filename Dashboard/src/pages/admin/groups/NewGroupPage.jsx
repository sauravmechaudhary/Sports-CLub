import { useTranslations } from "use-intl";

import { catalogApi } from "@/api/endpoints";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";

import { ClassGroupForm } from "./GroupForms";

const toOptions = (rows) =>
  rows.map((row) => ({ value: row.id, label: row.name }));

export function NewGroupPage() {
  const t = useTranslations("Admin.groups");
  usePageTitle(t("newTitle"));
  const { data, error, reload } = useApi(
    () => Promise.all([catalogApi.listDisciplines(), catalogApi.listLevels()]),
    [],
  );

  return (
    <>
      <PageHeader
        title={t("newTitle")}
        back={{ href: "/admin/groups", label: t("title") }}
      />
      {!data ? (
        <PageStatus error={error} onRetry={reload} />
      ) : (
        <Card className="max-w-2xl">
          <ClassGroupForm
            disciplines={toOptions(data[0])}
            levels={toOptions(data[1])}
          />
        </Card>
      )}
    </>
  );
}
