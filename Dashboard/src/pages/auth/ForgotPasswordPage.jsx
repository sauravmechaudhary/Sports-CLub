import { Link } from "react-router";
import { useTranslations } from "use-intl";

import { authApi } from "@/api/endpoints";
import { TextField } from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { usePageTitle } from "@/hooks/usePageTitle";
import { forgotPasswordSchema } from "@/schemas/auth";

export function ForgotPasswordPage() {
  const t = useTranslations("Auth.forgot");
  usePageTitle(t("title"));

  async function handleSubmit(values) {
    await authApi.forgotPassword(values);
    // Same answer whether or not the account exists, so the form can't be used to find
    // out who is a member.
    return t("sent");
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl font-bold uppercase tracking-wide">{t("title")}</h1>
        <p className="mt-1 text-sm text-neutral-600">{t("intro")}</p>
      </div>
      <Form action={handleSubmit} schema={forgotPasswordSchema}>
        <TextField
          name="email"
          type="email"
          label={t("email")}
          autoComplete="email"
          required
        />
        <SubmitButton>{t("submit")}</SubmitButton>
      </Form>
      <Link
        to="/login"
        className="text-sm font-medium text-brand-700 underline"
      >
        {t("backToLogin")}
      </Link>
    </div>
  );
}
