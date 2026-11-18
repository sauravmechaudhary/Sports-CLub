import { useTranslations } from "use-intl";

import { catalogApi } from "@/api/endpoints";
import { ActionButton } from "@/components/form/ActionButton";
import { TextAreaField, TextField } from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { disciplineSchema } from "@/schemas/catalog";

export function DisciplinesPage() {
  const t = useTranslations("Admin.disciplines");
  const tCommon = useTranslations("Common");
  usePageTitle(t("title"));
  const {
    data: disciplines,
    error,
    reload,
  } = useApi(catalogApi.listDisciplines, []);

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      {!disciplines ? (
        <PageStatus error={error} onRetry={reload} />
      ) : (
        <div className="flex flex-col gap-6">
          <Card title={t("addTitle")}>
            <DisciplineForm onSaved={reload} />
          </Card>

          {disciplines.length === 0 ? (
            <EmptyState>{t("empty")}</EmptyState>
          ) : (
            <ul className="flex flex-col gap-4">
              {disciplines.map((discipline) => (
                <li key={discipline.id}>
                  <Card
                    title={discipline.name}
                    description={t("groupCount", {
                      count: discipline.classGroupCount,
                    })}
                    actions={
                      <ActionButton
                        action={async () => {
                          await catalogApi.deleteDiscipline(discipline.id);
                          reload();
                        }}
                        variant="ghost"
                        confirmMessage={t("deleteConfirm")}
                      >
                        {tCommon("delete")}
                      </ActionButton>
                    }
                  >
                    <DisciplineForm discipline={discipline} onSaved={reload} />
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

/** Adds a new discipline, or edits the given one. */
function DisciplineForm({ discipline, onSaved }) {
  const t = useTranslations("Admin.disciplines");
  const tCommon = useTranslations("Common");

  async function handleSubmit(values) {
    if (discipline) await catalogApi.updateDiscipline(discipline.id, values);
    else await catalogApi.createDiscipline(values);
    onSaved();
    return discipline ? tCommon("saved") : t("created");
  }

  return (
    <Form
      action={handleSubmit}
      schema={disciplineSchema}
      resetOnSuccess={!discipline}
    >
      <TextField
        name="name"
        label={t("name")}
        defaultValue={discipline?.name}
        required
      />
      <TextAreaField
        name="description"
        label={t("description")}
        defaultValue={discipline?.description ?? ""}
      />
      <div>
        <SubmitButton variant={discipline ? "secondary" : "primary"}>
          {discipline ? tCommon("save") : t("create")}
        </SubmitButton>
      </div>
    </Form>
  );
}
