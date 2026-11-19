import { useEffect } from "react";
import { useTranslations } from "use-intl";

/** Sets the browser tab title: "Calendar · Sports Club Dashboard" (in the current language). */
export function usePageTitle(title) {
  const appName = useTranslations("Metadata")("title");
  useEffect(() => {
    document.title = title ? `${title} · ${appName}` : appName;
  }, [title, appName]);
}
