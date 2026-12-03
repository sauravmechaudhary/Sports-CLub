import { useEffect, useState, useTransition } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";

import { USE_MOCK } from "@/api/client";
import { errorToActionState } from "@/api/errors";
import { PasswordField, TextField } from "@/components/form/fields";
import { Form, FormMessage, SubmitButton } from "@/components/form/Form";
import { Button } from "@/components/ui/Button";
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
  const [googleNotice, setGoogleNotice] = useState(false);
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
    <div className="flex flex-col gap-4">
      {/* The "Log in" tab above is the visible title. */}
      <h1 className="sr-only">{t("title")}</h1>
      {notice && <FormMessage tone="success">{notice}</FormMessage>}

      <Form action={handleLogin} schema={loginSchema}>
        <TextField
          name="email"
          type="email"
          label={t("email")}
          placeholder={t("emailPlaceholder")}
          autoComplete="email"
          required
        />
        <div className="flex flex-col gap-1.5">
          <PasswordField
            name="password"
            label={t("password")}
            autoComplete="current-password"
            required
          />
          <Link
            to="/forgot-password"
            className="self-end text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            {t("forgot")}
          </Link>
        </div>
        <SubmitButton className="w-full text-base">{t("submit")}</SubmitButton>
      </Form>

      <p className="flex items-center gap-3 text-sm text-neutral-600 before:flex-1 before:border-t before:border-neutral-200 after:flex-1 after:border-t after:border-neutral-200">
        {t("orContinue")}
      </p>
      {/* Google sign-in needs the backend, which doesn't support it yet (see API.md). */}
      <Button
        variant="secondary"
        className="w-full text-base"
        onClick={() => setGoogleNotice(true)}
      >
        <GoogleIcon />
        {t("google")}
      </Button>
      {googleNotice && <FormMessage tone="info">{t("googleUnavailable")}</FormMessage>}

      <p className="text-center text-sm text-neutral-600">
        {t("noAccount")}{" "}
        <Link to="/signup" className="font-semibold text-brand-700 underline">
          {t("signUpLink")}
        </Link>
      </p>

      {import.meta.env.DEV && USE_MOCK && (
        <DevLogin onLogin={handleLogin} />
      )}
    </div>
  );
}

/**
 * Demo mode only: log in as a demo person with one click, or reset the demo data.
 * The demo people live in the in-browser mock API, which is loaded only here.
 */
function DevLogin({ onLogin }) {
  const t = useTranslations("Auth.login.dev");
  const tAll = useTranslations();
  const tRole = useTranslations("Roles");
  const [demo, setDemo] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [message, setMessage] = useState(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!import.meta.env.DEV || !USE_MOCK) return;

    let active = true;
    import("@/api/mock/devLogin").then((module) => {
      if (active) setDemo({ module, people: module.listDemoPeople() });
    });
    return () => {
      active = false;
    };
  }, []);

  if (!demo) return null;

  // One person of each role, or everyone after "Show all".
  const shown = showAll
    ? demo.people
    : ["ADMIN", "INSTRUCTOR", "MEMBER"]
        .map((role) => demo.people.find((person) => person.role === role))
        .filter(Boolean);

  function logInAs(person) {
    setMessage(null);
    startTransition(async () => {
      try {
        await onLogin({
          email: person.email,
          password: demo.module.DEMO_PASSWORD,
        });
      } catch (error) {
        setMessage({ tone: "error", text: errorToActionState(error, tAll).message });
      }
    });
  }

  function reset() {
    demo.module.resetDemoData();
    setDemo({ ...demo, people: demo.module.listDemoPeople() });
    setMessage({ tone: "success", text: t("resetDone") });
  }

  return (
    <section
      aria-labelledby="dev-login-title"
      className="flex flex-col gap-2 rounded-lg border border-dashed border-neutral-300 p-3"
    >
      <h2
        id="dev-login-title"
        className="text-xs font-semibold uppercase tracking-wider text-neutral-600"
      >
        {t("title")}
      </h2>
      <p className="text-sm text-neutral-600">{t("hint")}</p>
      {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}
      <ul className="flex flex-wrap gap-1.5">
        {shown.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              disabled={pending}
              onClick={() => logInAs(person)}
              className="min-h-10 rounded-md bg-neutral-100 px-2.5 text-left text-sm hover:bg-brand-100 disabled:opacity-60"
            >
              <b className="font-semibold">{person.name}</b> ·{" "}
              {tRole(person.role)}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          aria-expanded={showAll}
          className="min-h-10 text-sm font-semibold text-brand-700 underline"
        >
          {showAll
            ? t("showFewer")
            : t("showAll", { count: demo.people.length })}
        </button>
        <button
          type="button"
          onClick={reset}
          className="min-h-10 text-sm text-neutral-600 underline"
        >
          {t("reset")}
        </button>
      </div>
    </section>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z"
      />
      <path
        fill="#34A853"
        d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.7 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z"
      />
      <path
        fill="#EA4335"
        d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7.1l3.6 2.8C6.6 7.3 9.1 5.4 12 5.4z"
      />
    </svg>
  );
}
