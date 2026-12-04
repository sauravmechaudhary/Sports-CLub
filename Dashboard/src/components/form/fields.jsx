import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { useTranslations } from "use-intl";

import { cx } from "@/lib/cx";

import { useFieldError } from "./Form";

const INPUT_CLASSES =
  "min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-base text-neutral-900 " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700";

function inputClasses(hasError) {
  return cx(INPUT_CLASSES, hasError ? "border-red-600" : "border-neutral-400");
}

/** Label, input, hint and error message, linked together for screen readers. */
function FieldShell({ id, label, hint, error, required, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-neutral-900">
        {label}
        {required && (
          <span aria-hidden className="text-red-700">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-neutral-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id, hint, error) {
  return (
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") ||
    undefined
  );
}

export function TextField({
  name,
  label,
  hint,
  required,
  className,
  ...inputProps
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
    >
      <input
        id={id}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cx(inputClasses(Boolean(error)), className)}
        {...inputProps}
      />
    </FieldShell>
  );
}

/** Password input with an eye button that shows or hides what was typed. */
export function PasswordField({
  name,
  label,
  hint,
  required,
  className,
  ...inputProps
}) {
  const t = useTranslations("Common");
  const id = useId();
  const error = useFieldError(name);
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
    >
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className={cx(inputClasses(Boolean(error)), "pr-12", className)}
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          title={visible ? t("hidePassword") : t("showPassword")}
          aria-pressed={visible}
          aria-controls={id}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-neutral-600 hover:text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-700"
        >
          <Icon aria-hidden className="size-5" />
        </button>
      </div>
    </FieldShell>
  );
}

export function TextAreaField({
  name,
  label,
  hint,
  required,
  ...textareaProps
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
    >
      <textarea
        id={id}
        name={name}
        rows={3}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={inputClasses(Boolean(error))}
        {...textareaProps}
      />
    </FieldShell>
  );
}

/** options: [{ value, label }]; `placeholder` adds an empty first option. */
export function SelectField({
  name,
  label,
  hint,
  required,
  options,
  placeholder,
  ...selectProps
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
    >
      <select
        id={id}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={inputClasses(Boolean(error))}
        {...selectProps}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

const CHECKBOX_CLASSES = "mt-0.5 size-5 shrink-0 accent-brand-700";

/** One checkbox with its label. Sends "on" when checked. */
export function CheckboxField({
  name,
  label,
  hint,
  defaultChecked,
  checked,
  onChange,
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-11 items-start gap-3 py-2">
        <input
          id={id}
          type="checkbox"
          name={name}
          {...(checked === undefined
            ? { defaultChecked }
            : { checked, onChange })}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className={CHECKBOX_CLASSES}
        />
        <label htmlFor={id} className="text-sm text-neutral-900">
          {label}
        </label>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-neutral-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** Radio buttons sharing one name. options: [{ value, label, hint? }] */
export function RadioGroupField({ name, legend, options, defaultValue, hint }) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <fieldset
      aria-describedby={describedBy(id, hint, error)}
      className="flex flex-col gap-1"
    >
      <legend className="mb-1 text-sm font-medium text-neutral-900">
        {legend}
      </legend>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-neutral-600">
          {hint}
        </p>
      )}
      {options.map((option) => (
        <label
          key={option.value}
          className="flex min-h-11 items-start gap-3 py-2 text-sm"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            defaultChecked={defaultValue === option.value}
            className={CHECKBOX_CLASSES}
          />
          <span>
            <span className="block text-neutral-900">{option.label}</span>
            {option.hint && (
              <span className="block text-neutral-600">{option.hint}</span>
            )}
          </span>
        </label>
      ))}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Several checkboxes sharing one name; the form receives the checked values as a list. */
export function CheckboxGroupField({
  name,
  legend,
  options,
  defaultValues = [],
  hint,
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <fieldset
      aria-describedby={describedBy(id, hint, error)}
      className="flex flex-col gap-1"
    >
      <legend className="mb-1 text-sm font-medium text-neutral-900">
        {legend}
      </legend>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-neutral-600">
          {hint}
        </p>
      )}
      <div className="grid gap-x-4 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 items-center gap-3 text-sm"
          >
            <input
              type="checkbox"
              name={name}
              value={option.value}
              defaultChecked={defaultValues.includes(option.value)}
              className={CHECKBOX_CLASSES}
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}
