import { Link } from "react-router";
import { useTranslations } from "use-intl";

import { usePageTitle } from "@/hooks/usePageTitle";

// Placeholder text: the club should replace it with its official privacy notice.
export function PrivacyPage() {
  const t = useTranslations("Privacy");
  usePageTitle(t("title"));
  return (
    <article className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide">{t("title")}</h1>
      <p>{t("controller")}</p>
      <p>{t("data")}</p>
      <p>{t("purpose")}</p>
      <p>{t("rights")}</p>
      <Link
        to="/signup"
        className="text-sm font-medium text-brand-700 underline"
      >
        {t("back")}
      </Link>
    </article>
  );
}
