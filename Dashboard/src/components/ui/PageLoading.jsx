import { useTranslations } from "use-intl";

/** Placeholder shown while a page loads its data. */
export function PageLoading() {
  const t = useTranslations("Common");
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-4">
      <span className="sr-only">{t("loading")}</span>
      <div className="h-8 w-48 rounded bg-neutral-200" />
      <div className="h-24 rounded-xl bg-neutral-200" />
      <div className="h-24 rounded-xl bg-neutral-200" />
    </div>
  );
}
