import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";

import { TextField } from "@/components/form/fields";
import { Form, FormMessage, SubmitButton } from "@/components/form/Form";
import { useAuth } from "@/context/AuthContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { loginSchema } from "@/schemas/auth";

/** Only allow redirects to paths inside this app (prevents "open redirect" attacks). */
function safeRedirectPath(value) {
  return value &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\")
    ? value
    : "/calendar";
}

export function LoginPage() {
  const t = useTranslations("Auth.login");
  usePageTitle(t("title"));
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, login, sessionExpired } = useAuth();
  const redirectTo = safeRedirectPath(params.get("callbackUrl"));

  if (user) return <Navigate to={redirectTo} replace />;

  const notice = params.has("passwordSet")
    ? t("passwordSet")
    : params.has("passwordChanged")
      ? t("passwordChanged")
      : sessionExpired
        ? t("sessionExpired")
        : null;

  async function handleLogin(values) {
    await login(values);
    navigate(redirectTo, { replace: true });
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {notice && <FormMessage tone="success">{notice}</FormMessage>}
      <Form action={handleLogin} schema={loginSchema}>
        <TextField
          name="email"
          type="email"
          label={t("email")}
          autoComplete="email"
          required
        />
        <TextField
          name="password"
          type="password"
          label={t("password")}
          autoComplete="current-password"
          required
        />
        <SubmitButton>{t("submit")}</SubmitButton>
      </Form>
      <p className="text-sm">
        <Link
          to="/forgot-password"
          className="font-medium text-brand-700 underline"
        >
          {t("forgot")}
        </Link>
      </p>
      <p className="border-t border-neutral-200 pt-4 text-sm text-neutral-700">
        {t("noAccount")}{" "}
        <Link to="/signup" className="font-medium text-brand-700 underline">
          {t("signUpLink")}
        </Link>
      </p>
    </div>
  );
}
