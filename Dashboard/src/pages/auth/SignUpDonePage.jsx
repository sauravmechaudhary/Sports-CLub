import { useTranslations } from "use-intl";

import { LinkButton } from "@/components/ui/Button";
import { usePageTitle } from "@/hooks/usePageTitle";

export function SignUpDonePage() {
  const t = useTranslations("Auth.signupDone");
  usePageTitle(t("title"));
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide">{t("title")}</h1>
      <p className="text-neutral-700">{t("body")}</p>
      <LinkButton href="/login">{t("backToLogin")}</LinkButton>
    </div>
  );
}
