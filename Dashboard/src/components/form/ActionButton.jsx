import { startTransition, useActionState } from "react";
import { useTranslations } from "use-intl";

import { errorToActionState } from "@/api/errors";
import { Button } from "@/components/ui/Button";

/**
 * A single button that calls the API, e.g. "Approve" or "Cancel session", and shows the
 * result below it.
 *
 * action(): async; return a success message, or throw the ApiError to show the error.
 * confirmMessage: ask the user to confirm first (for destructive actions).
 */
export function ActionButton({
  action,
  confirmMessage,
  children,
  ...buttonProps
}) {
  const t = useTranslations();
  const [state, run, pending] = useActionState(
    async () => {
      try {
        const message = await action();
        return { status: "success", message: message || undefined };
      } catch (error) {
        return errorToActionState(error, t);
      }
    },
    { status: "idle" },
  );

  function handleClick() {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    startTransition(() => run());
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <Button
        onClick={handleClick}
        disabled={pending}
        aria-busy={pending}
        {...buttonProps}
      >
        {children}
      </Button>
      {state.message && (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={
            state.status === "error"
              ? "text-sm text-red-700"
              : "text-sm text-green-800"
          }
        >
          {state.message}
        </p>
      )}
    </div>
  );
}
