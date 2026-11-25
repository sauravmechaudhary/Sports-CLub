import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslations } from "use-intl";

import { errorToActionState } from "@/api/errors";
import { Button } from "@/components/ui/Button";
import { cx } from "@/lib/cx";
import { formDataToObject } from "@/lib/form-data";
import { translateIssues } from "@/lib/validation";

const FormStateContext = createContext({ fieldErrors: {}, pending: false });

/** The first error message for a field of the surrounding <Form>, if any. */
export function useFieldError(name) {
  return useContext(FormStateContext).fieldErrors[name]?.[0];
}

const initialState = { status: "idle" };

/**
 * A form that validates with a Zod schema in the browser, then runs `action` and shows
 * the result: a message at the top and errors under each field (see fields.jsx).
 *
 * action(values, formData): async; `values` is the schema's parsed output (or the plain
 *   form values without a schema). Return a success message to show it, or throw the
 *   ApiError from the request to show the error.
 * resetOnSuccess: clear the fields after a successful submit (e.g. "add" forms).
 * confirmMessage: ask the user to confirm before sending (destructive actions).
 */
export function Form({
  action,
  schema,
  resetOnSuccess,
  confirmMessage,
  className,
  children,
  ...rest
}) {
  const t = useTranslations();
  const tValidation = useTranslations("Validation");
  const formRef = useRef(null);
  const [clientErrors, setClientErrors] = useState(null);

  const [state, dispatch, pending] = useActionState(
    async (_previous, { values, formData }) => {
      try {
        const message = await action(values, formData);
        return { status: "success", message: message || undefined };
      } catch (error) {
        return errorToActionState(error, t);
      }
    },
    initialState,
  );

  useEffect(() => {
    if (resetOnSuccess && state.status === "success") formRef.current?.reset();
  }, [state, resetOnSuccess]);

  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    let values = formDataToObject(formData);
    if (schema) {
      const result = schema.safeParse(values);
      if (!result.success) {
        setClientErrors(translateIssues(result.error, tValidation));
        return;
      }
      values = result.data;
    }
    setClientErrors(null);
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    startTransition(() => dispatch({ values, formData }));
  }

  const fieldErrors = clientErrors ?? state.fieldErrors ?? {};
  const message = clientErrors ? tValidation("fixErrors") : state.message;
  const isError = clientErrors !== null || state.status === "error";

  return (
    <FormStateContext value={{ fieldErrors, pending }}>
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate={Boolean(schema)}
        className={cx("flex flex-col gap-4", className)}
        {...rest}
      >
        {message && (
          <FormMessage tone={isError ? "error" : "success"}>
            {message}
          </FormMessage>
        )}
        {children}
      </form>
    </FormStateContext>
  );
}

const MESSAGE_TONES = {
  error: "border-red-300 bg-red-50 text-red-900",
  success: "border-green-300 bg-green-50 text-green-900",
  info: "border-brand-100 bg-brand-50 text-brand-800",
};

/** tone: "error" | "success" | "info" */
export function FormMessage({ tone, children }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "rounded-lg border px-3 py-2 text-sm",
        MESSAGE_TONES[tone] ?? MESSAGE_TONES.success,
      )}
    >
      {children}
    </p>
  );
}

/** Submit button that is disabled while the form is being sent. */
export function SubmitButton({ children, variant = "primary", ...props }) {
  const { pending } = useContext(FormStateContext);
  return (
    <Button
      type="submit"
      variant={variant}
      disabled={pending}
      aria-busy={pending}
      {...props}
    >
      {children}
    </Button>
  );
}
