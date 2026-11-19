import { useEffect } from "react";

/** Sets the browser tab title: "Calendar · EHMS Members". */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · EHMS Members` : "EHMS Members";
  }, [title]);
}
