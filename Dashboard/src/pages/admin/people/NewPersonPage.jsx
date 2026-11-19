import { useTranslations } from "use-intl";

import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { usePageTitle } from "@/hooks/usePageTitle";

import { CreatePersonForm } from "./PersonForms";

export function NewPersonPage() {
  const t = useTranslations("Admin.people");
  usePageTitle(t("newTitle"));
  return (
    <>
      <PageHeader
        title={t("newTitle")}
        description={t("newIntro")}
        back={{ href: "/admin/people", label: t("title") }}
      />
      <Card className="max-w-2xl">
        <CreatePersonForm />
      </Card>
    </>
  );
}
