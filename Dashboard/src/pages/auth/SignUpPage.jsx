import { Link, useNavigate } from "react-router";
import { useTranslations } from "use-intl";

import { authApi, catalogApi } from "@/api/endpoints";
import {
  CheckboxField,
  CheckboxGroupField,
  TextField,
} from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import { PageStatus } from "@/components/ui/PageStatus";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { signUpSchema } from "@/schemas/auth";

export function SignUpPage() {
  const t = useTranslations("Auth.signup");
  usePageTitle(t("title"));
  const navigate = useNavigate();
  const {
    data: disciplines,
    error,
    reload,
  } = useApi(catalogApi.listDisciplines, []);

  async function handleSignUp(values) {
    await authApi.signUp(values);
    navigate("/signup/done");
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-sm text-neutral-600">{t("intro")}</p>
      </div>
      {!disciplines ? (
        <PageStatus error={error} onRetry={reload} />
      ) : (
        <Form action={handleSignUp} schema={signUpSchema}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              name="firstName"
              label={t("firstName")}
              autoComplete="given-name"
              required
            />
            <TextField
              name="lastName"
              label={t("lastName")}
              autoComplete="family-name"
              required
            />
          </div>
          <TextField
            name="email"
            type="email"
            label={t("email")}
            autoComplete="email"
            required
          />
          <TextField
            name="phone"
            type="tel"
            label={t("phone")}
            autoComplete="tel"
          />
          <TextField
            name="password"
            type="password"
            label={t("password")}
            hint={t("passwordHint")}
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
          {disciplines.length > 0 && (
            <CheckboxGroupField
              name="disciplineIds"
              legend={t("interests")}
              hint={t("interestsHint")}
              options={disciplines.map((d) => ({ value: d.id, label: d.name }))}
            />
          )}
          <CheckboxField
            name="gdprConsent"
            label={t.rich("consent", {
              link: (chunks) => (
                <Link
                  to="/privacy"
                  target="_blank"
                  className="font-medium text-brand-700 underline"
                >
                  {chunks}
                </Link>
              ),
            })}
          />
          <SubmitButton>{t("submit")}</SubmitButton>
        </Form>
      )}
      <p className="border-t border-neutral-200 pt-4 text-sm text-neutral-700">
        {t("haveAccount")}{" "}
        <Link to="/login" className="font-medium text-brand-700 underline">
          {t("loginLink")}
        </Link>
      </p>
    </div>
  );
}
