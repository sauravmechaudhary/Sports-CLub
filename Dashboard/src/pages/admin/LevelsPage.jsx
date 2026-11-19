import { useTranslations } from "use-intl";

import { catalogApi } from "@/api/endpoints";
import { ActionButton } from "@/components/form/ActionButton";
import { TextField } from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { levelSchema } from "@/schemas/catalog";

export function LevelsPage() {
  const t = useTranslations("Admin.levels");
  const tCommon = useTranslations("Common");
  usePageTitle(t("title"));
  const { data: levels, error, reload } = useApi(catalogApi.listLevels, []);

  if (!levels) {
    return (
      <>
        <PageHeader title={t("title")} description={t("intro")} />
        <PageStatus error={error} onRetry={reload} />
      </>
    );
  }
  const nextSortOrder = (levels.at(-1)?.sortOrder ?? 0) + 1;

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="flex flex-col gap-6">
        <Card title={t("addTitle")}>
          {/* A new key after each change updates the suggested sort order. */}
          <LevelForm
            key={nextSortOrder}
            nextSortOrder={nextSortOrder}
            onSaved={reload}
          />
        </Card>

        {levels.length === 0 ? (
          <EmptyState>{t("empty")}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-4">
            {levels.map((level) => (
              <li key={level.id}>
                <Card
                  title={level.name}
                  description={t("groupCount", {
                    count: level.classGroupCount,
                  })}
                  actions={
                    <ActionButton
                      action={async () => {
                        await catalogApi.deleteLevel(level.id);
                        reload();
                      }}
                      variant="ghost"
                      confirmMessage={t("deleteConfirm")}
                    >
                      {tCommon("delete")}
                    </ActionButton>
                  }
                >
                  <LevelForm
                    level={level}
                    nextSortOrder={nextSortOrder}
                    onSaved={reload}
                  />
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/** Adds a new level, or edits the given one. */
function LevelForm({ level, nextSortOrder, onSaved }) {
  const t = useTranslations("Admin.levels");
  const tCommon = useTranslations("Common");

  async function handleSubmit(values) {
    if (level) await catalogApi.updateLevel(level.id, values);
    else await catalogApi.createLevel(values);
    onSaved();
    return level ? tCommon("saved") : t("created");
  }

  return (
    <Form action={handleSubmit} schema={levelSchema} resetOnSuccess={!level}>
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <TextField
          name="name"
          label={t("name")}
          defaultValue={level?.name}
          required
        />
        <TextField
          name="sortOrder"
          type="number"
          inputMode="numeric"
          min={0}
          label={t("sortOrder")}
          hint={t("sortOrderHint")}
          defaultValue={level?.sortOrder ?? nextSortOrder}
          required
        />
      </div>
      <div>
        <SubmitButton variant={level ? "secondary" : "primary"}>
          {level ? tCommon("save") : t("create")}
        </SubmitButton>
      </div>
    </Form>
  );
}
