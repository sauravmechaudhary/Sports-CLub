import { useTranslations } from "use-intl";

import { LOCALES, useLocaleSetting } from "@/i18n/IntlProvider";
import { cx } from "@/lib/cx";

/** EN | FI toggle. The choice is remembered on this device. */
export function LanguageSwitcher({ className }) {
  const t = useTranslations("Language");
  const { locale, setLocale } = useLocaleSetting();

  return (
    <div
      role="group"
      aria-label={t("label")}
      className={cx(
        "inline-flex rounded-lg border border-neutral-300 bg-white p-0.5",
        className,
      )}
    >
      {LOCALES.map((option) => (
        <button
          key={option.code}
          type="button"
          lang={option.code}
          aria-label={option.name}
          title={option.name}
          aria-pressed={locale === option.code}
          onClick={() => setLocale(option.code)}
          className={cx(
            "min-h-10 min-w-11 rounded-md px-2 text-sm font-semibold",
            locale === option.code
              ? "bg-brand-700 text-white"
              : "text-neutral-700 hover:bg-neutral-100",
          )}
        >
          {option.short}
        </button>
      ))}
    </div>
  );
}
