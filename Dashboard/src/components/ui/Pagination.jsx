import { useTranslations } from "use-intl";

import { LinkButton } from "./Button";

/** Previous/next links that keep the other query parameters (the filters). */
export function Pagination({ page, pageCount, params, basePath }) {
  const t = useTranslations("Common");
  if (pageCount <= 1) return null;

  function hrefFor(target) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value && key !== "page") query.set(key, value);
    }
    if (target > 1) query.set("page", String(target));
    const search = query.toString();
    return search ? `${basePath}?${search}` : basePath;
  }

  return (
    <nav
      aria-label={t("pagination")}
      className="mt-4 flex items-center justify-between gap-2"
    >
      {page > 1 ? (
        <LinkButton href={hrefFor(page - 1)}>{t("previous")}</LinkButton>
      ) : (
        <span />
      )}
      <span className="text-sm text-neutral-700">
        {t("pageOf", { page, pageCount })}
      </span>
      {page < pageCount ? (
        <LinkButton href={hrefFor(page + 1)}>{t("next")}</LinkButton>
      ) : (
        <span />
      )}
    </nav>
  );
}
