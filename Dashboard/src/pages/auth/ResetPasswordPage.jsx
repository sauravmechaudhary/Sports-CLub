import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router";
import { useTranslations } from "use-intl";

import { authApi } from "@/api/endpoints";
import { USE_MOCK } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import { PasswordField } from "@/components/form/fields";
import { Form, FormMessage, SubmitButton } from "@/components/form/Form";
import { LinkButton } from "@/components/ui/Button";
import { usePageTitle } from "@/hooks/usePageTitle";
import { resetPasswordSchema } from "@/schemas/auth";

function readRecoveryToken(location) {
  const params = new URLSearchParams(
    location.hash.replace(/^#/, "")
  );

  const token = USE_MOCK
    ? new URLSearchParams(location.search).get("token")
    : params.get("token");

  if (
    !token ||
    token.length > 512 ||
    /\s/.test(token)
  ) {
    return null;
  }

  return token;
}

export function ResetPasswordPage() {
  const t = useTranslations("Auth.reset");
  const tSignup = useTranslations("Auth.signup");
  usePageTitle(t("title"));

  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();

  // Capture the token without modifying the URL during rendering.
  const [token, setToken] = useState(
    () => readRecoveryToken(location)
  );

  const [invalidLink, setInvalidLink] = useState(false);

  // Remove recovery credentials from the visible URL.
  // The token remains only in temporary component state.
  useEffect(() => {
    if (!location.hash && !location.search) {
      return;
    }

    const incomingToken = readRecoveryToken(location);

    setToken(incomingToken);
    setInvalidLink(false);

    navigate("/reset-password", { replace: true });
  }, [location.hash, location.search, navigate]);

  async function handleSubmit(values) {
    try {
      await authApi.resetPassword({
        token,
        password: values.password,
      });
    } catch (error) {
      if (
        error.code === "invalidToken" ||
        error.code === "invalidLink"
      ) {
        setToken(null);
        setInvalidLink(true);
        return;
      }

      throw error;
    }

    setToken(null);

    await logout({
      skipApi: true,
      redirectTo: "/login?passwordSet=1",
    });

    navigate("/login?passwordSet=1", { replace: true });
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
        {t("title")}
      </h1>

      {token && !invalidLink ? (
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
          <FormMessage tone="error">
            {t(invalidLink ? "invalidLink" : "missingToken")}
          </FormMessage>
          <LinkButton href="/forgot-password">
            {t("requestNew")}
          </LinkButton>
        </>
      )}
    </div>
  );
}
