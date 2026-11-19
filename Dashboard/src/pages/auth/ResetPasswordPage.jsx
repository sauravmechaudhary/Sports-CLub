import { useNavigate, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";

import { authApi } from "@/api/endpoints";
import { TextField } from "@/components/form/fields";
import { Form, FormMessage, SubmitButton } from "@/components/form/Form";
import { LinkButton } from "@/components/ui/Button";
import { usePageTitle } from "@/hooks/usePageTitle";
import { resetPasswordSchema } from "@/schemas/auth";

/** Opened from the emailed link: /reset-password?token=… */
export function ResetPasswordPage() {
  const t = useTranslations("Auth.reset");
  const tSignup = useTranslations("Auth.signup");
  usePageTitle(t("title"));
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token");

  async function handleSubmit(values) {
    await authApi.resetPassword(values);
    navigate("/login?passwordSet=1", { replace: true });
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {token ? (
        <Form action={handleSubmit} schema={resetPasswordSchema}>
          <input type="hidden" name="token" value={token} />
          <TextField
            name="password"
            type="password"
            label={t("password")}
            hint={tSignup("passwordHint")}
            autoComplete="new-password"
            required
          />
          <TextField
            name="confirmPassword"
            type="password"
            label={t("confirmPassword")}
            autoComplete="new-password"
            required
          />
          <SubmitButton>{t("submit")}</SubmitButton>
        </Form>
      ) : (
        <>
          <FormMessage tone="error">{t("missingToken")}</FormMessage>
          <LinkButton href="/forgot-password">{t("requestNew")}</LinkButton>
        </>
      )}
    </div>
  );
}
