import { useTranslations } from "use-intl";

import { LOCALES, useLocaleSetting } from "@/i18n/IntlProvider";
import { cx } from "@/lib/cx";

/**
 * EN | FI toggle. The choice is remembered on this device.
 * tone: "light" on white backgrounds, "dark" on navy (sidebar, login pop-up).
 */
export function LanguageSwitcher({ className, tone = "light" }) {
  const t = useTranslations("Language");
  const { locale, setLocale } = useLocaleSetting();
  const dark = tone === "dark";

  return (
    <div
      role="group"
      aria-label={t("label")}
      className={cx(
        "inline-flex rounded-lg border p-0.5",
        dark ? "border-white/30" : "border-neutral-300 bg-white",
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
              ? "bg-brand-500 text-ink"
              : dark
                ? "text-white/80 hover:bg-white/10 hover:text-white"
                : "text-neutral-700 hover:bg-neutral-100",
          )}
        >
          {option.short}
        </button>
      ))}
    </div>
  );
}
