import { useTranslations } from "use-intl";

import { exportApi } from "@/api/endpoints";
import { TextField } from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { usePageTitle } from "@/hooks/usePageTitle";
import { saveBlob } from "@/lib/download";
import {
  EXPORT_DATASETS,
  EXPORT_FORMATS,
  exportQuerySchema,
} from "@/schemas/export";

const RADIO_LABEL =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-neutral-300 px-3 " +
  "has-[:checked]:border-brand-700 has-[:checked]:bg-brand-50";

export function ExportPage() {
  const t = useTranslations("Admin.export");
  usePageTitle(t("title"));

  // The download needs the login token, so it is fetched and then saved as a file
  // (a plain link to the API couldn't send the Authorization header).
  async function handleDownload(values) {
    const { blob, fileName } = await exportApi.download(values);
    saveBlob(blob, fileName);
  }

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <Card className="max-w-2xl">
        <Form
          action={handleDownload}
          schema={exportQuerySchema}
          className="gap-6"
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{t("dataset")}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {EXPORT_DATASETS.map((dataset, index) => (
                <label key={dataset} className={RADIO_LABEL}>
                  <input
                    type="radio"
                    name="dataset"
                    value={dataset}
                    defaultChecked={index === 0}
                    className="size-5 accent-brand-700"
                  />
                  {t(`datasets.${dataset}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{t("format")}</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {EXPORT_FORMATS.map((format, index) => (
                <label key={format} className={RADIO_LABEL}>
                  <input
                    type="radio"
                    name="format"
                    value={format}
                    defaultChecked={index === 0}
                    className="size-5 accent-brand-700"
                  />
                  {t(`formats.${format}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">{t("dateRange")}</legend>
            <p className="text-sm text-neutral-600">{t("dateRangeHint")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="from" type="date" label={t("from")} />
              <TextField name="to" type="date" label={t("to")} />
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton>{t("download")}</SubmitButton>
            <p className="text-sm text-neutral-600">{t("logged")}</p>
          </div>
        </Form>
      </Card>
    </>
  );
}
