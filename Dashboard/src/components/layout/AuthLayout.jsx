import { Outlet } from "react-router";
import { useTranslations } from "use-intl";

import { LanguageSwitcher } from "@/components/LanguageSwitcher";

/** Centered single-column layout for the public pages (login, sign-up, …). */
export function AuthLayout() {
  const t = useTranslations("Auth.layout");
  const tNav = useTranslations("Nav");
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-8 sm:justify-center">
      <div className="w-full max-w-md">
        <div className="mb-2 flex justify-end">
          <LanguageSwitcher />
        </div>
        <p className="mb-6 text-center">
          <span className="block text-2xl font-bold text-brand-800">
            {tNav("appName")}
          </span>
          <span className="text-sm text-neutral-600">{t("tagline")}</span>
        </p>
        <main className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
