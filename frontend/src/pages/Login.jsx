// /login: the login now lives in the Dashboard app (its login pop-up), so this page only
// sends the visitor there. /login?tab=signup opens it on "Create account".
// The address of the Dashboard is set in src/lib/authLinks.js.
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthLink } from '../lib/authLinks.js';

export default function Login() {
  const { t } = useTranslation();
  const authLink = useAuthLink();
  const tab = new URLSearchParams(window.location.search).get('tab') === 'signup' ? 'signup' : 'login';
  const target = authLink(tab);
  // If the Dashboard address points back at this website (e.g. the website itself runs on
  // port 5174), forwarding would reload this page forever. Explain instead.
  const pointsHere = new URL(target).origin === window.location.origin;

  useEffect(() => {
    if (!pointsHere) window.location.replace(target);
  }, [target, pointsHere]);

  if (pointsHere) {
    return (
      <p className="mx-auto max-w-xl p-8 text-center">
        The Dashboard should run at <b>{new URL(target).origin}</b>, but this website is running there.
        Run the website on port 5173 and the Dashboard on 5174 (<code>cd Dashboard &amp;&amp; npm run dev</code>),
        or set VITE_DASHBOARD_URL (see src/lib/authLinks.js).
      </p>
    );
  }

  // Shown only for a moment, or if the redirect is blocked.
  return (
    <p className="p-8 text-center">
      <a href={target} className="font-semibold text-pitch-600 underline">{t(tab === 'signup' ? 'auth.signup' : 'auth.login')}</a>
    </p>
  );
}
