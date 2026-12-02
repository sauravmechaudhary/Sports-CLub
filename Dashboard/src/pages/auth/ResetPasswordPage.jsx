
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";

import { supabase } from "@/lib/supabase";
import { PasswordField } from "@/components/form/fields";
import { Form, FormMessage, SubmitButton } from "@/components/form/Form";
import { LinkButton } from "@/components/ui/Button";
import { usePageTitle } from "@/hooks/usePageTitle";
import { resetPasswordSchema } from "@/schemas/auth";

export function ResetPasswordPage() {
  const t = useTranslations("Auth.reset");
  const tSignup = useTranslations("Auth.signup");
  usePageTitle(t("title"));

  const navigate = useNavigate();
  const [sessionReady, setSessionReady] = useState(false);
  const [validSession, setValidSession] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (mounted) {
        setValidSession(!error && Boolean(data.session));
        setSessionReady(true);
      }
    }

    checkSession();

    return () => {
      mounted = false;
    };
  }, []);

  async function handleSubmit(values) {
    const { error } = await supabase.auth.updateUser({
      password: values.password,
    });

    if (error) {
      throw error;
    }

    await supabase.auth.signOut();
    navigate("/login?passwordSet=1", { replace: true });
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
        {t("title")}
      </h1>

      {!sessionReady ? (
        <p>Verifying your password link...</p>
      ) : validSession ? (
        <Form action={handleSubmit} schema={resetPasswordSchema}>
          <PasswordField
            name="password"
            label={t("password")}
            hint={tSignup("passwordHint")}
            autoComplete="new-password"
            required
          />
          <PasswordField
            name="confirmPassword"
            label={t("confirmPassword")}
            autoComplete="new-password"
            required
          />
          <SubmitButton>{t("submit")}</SubmitButton>
        </Form>
      ) : (
        <>
          <FormMessage tone="error">{t("missingToken")}</FormMessage>
          <LinkButton href="/forgot-password">
            {t("requestNew")}
          </LinkButton>
        </>
      )}
    </div>
  );
}
