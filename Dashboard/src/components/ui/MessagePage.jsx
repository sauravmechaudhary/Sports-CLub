import { useTranslations } from "use-intl";

import { cx } from "@/lib/cx";

import { Button, LinkButton } from "./Button";

/**
 * "Page not found", "No access" and "Something went wrong". With `fullPage` it fills the
 * screen (used outside the app layout); otherwise it sits inside the page content.
 */
function MessagePage({ title, body, fullPage, children }) {
  const Tag = fullPage ? "main" : "div";
  return (
    <Tag
      className={cx(
        "mx-auto flex max-w-md flex-col justify-center gap-4",
        fullPage ? "min-h-dvh px-4" : "py-12",
      )}
    >
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-neutral-700">{body}</p>
      {children}
    </Tag>
  );
}

export function NotFound({ fullPage }) {
  const t = useTranslations("NotFound");
  return (
    <MessagePage title={t("title")} body={t("body")} fullPage={fullPage}>
      <LinkButton href="/calendar" variant="primary">
        {t("home")}
      </LinkButton>
    </MessagePage>
  );
}

/** For a logged-in person who isn't allowed to see the page (HTTP 403). */
export function Forbidden({ fullPage }) {
  const t = useTranslations("Forbidden");
  return (
    <MessagePage title={t("title")} body={t("body")} fullPage={fullPage}>
      <LinkButton href="/calendar" variant="primary">
        {t("home")}
      </LinkButton>
    </MessagePage>
  );
}

export function ErrorMessage({ fullPage, network, onRetry }) {
  const t = useTranslations("ErrorPage");
  return (
    <MessagePage
      title={t("title")}
      body={network ? t("network") : t("body")}
      fullPage={fullPage}
    >
      {onRetry && (
        <Button variant="primary" onClick={onRetry}>
          {t("retry")}
        </Button>
      )}
    </MessagePage>
  );
}
