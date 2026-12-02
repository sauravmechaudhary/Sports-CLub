// The login pop-up. "Log in" and "Join the club" add ?auth=login or ?auth=signup to the
// address (see lib/authLinks.js), and this shows the Dashboard's login box over the page.
//
// The box belongs to the Dashboard app (Dashboard/). It is loaded in a see-through <iframe>
// that covers the window, and the Dashboard tells this page what to do with messages
// (listed in Dashboard/src/lib/embed.js):
//   ready  -> show the box (a spinner turns until then)
//   close  -> Esc or a click outside the box: close the pop-up and stay on this page.
//             "Back to home" (home: true): close it and go to Home.
//   open   -> logged in: open that page of the Dashboard in this window
//   lang   -> the language was changed in the pop-up: change it here too
// The browser's Back button closes the pop-up as well.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DASHBOARD_URL, dashboardAuthUrl } from '../../lib/authLinks.js';

const DASHBOARD_ORIGIN = new URL(DASHBOARD_URL).origin;
// If this website is itself inside a frame (for example loaded into the pop-up because
// VITE_DASHBOARD_URL points at the website), never open a pop-up inside the pop-up.
const IN_FRAME = window.self !== window.top;
// If the Dashboard hasn't answered after this long, explain what may be wrong.
const SLOW_AFTER_MS = 8000;

export default function LoginPopup() {
  const location = useLocation();
  const navigate = useNavigate();
  const tab = new URLSearchParams(location.search).get('auth'); // 'login' | 'signup' | null
  if (IN_FRAME || (tab !== 'login' && tab !== 'signup')) return null;

  // Close = remove ?auth= from the address. home: true also goes to the Home page.
  const close = ({ home = false } = {}) => {
    const params = new URLSearchParams(location.search);
    params.delete('auth');
    const search = home ? '' : params.toString();
    navigate({ pathname: home ? '/' : location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  };

  return createPortal(<Popup key={tab} tab={tab} onClose={close} />, document.body);
}

function Popup({ tab, onClose }) {
  const { t, i18n } = useTranslation();
  const frame = useRef(null);
  // Fixed while the pop-up is open, so changing the language in it doesn't reload the form.
  const [src] = useState(() => dashboardAuthUrl(tab, i18n.language));
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'slow'
  // The Dashboard address points at this website: loading it would show the website again.
  const pointsHere = DASHBOARD_ORIGIN === window.location.origin;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const label = t(tab === 'signup' ? 'auth.signup' : 'auth.login');

  // While open: the page behind can't be scrolled, clicked or reached with Tab, and Esc
  // closes the pop-up. Afterwards the focus goes back to the button that opened it.
  useEffect(() => {
    const root = document.getElementById('root');
    const html = document.documentElement;
    const opener = document.activeElement;
    const overflow = html.style.overflow;
    html.style.overflow = 'hidden';
    if (root) root.inert = true;
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      html.style.overflow = overflow;
      if (root) root.inert = false;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  // Messages from the Dashboard in the pop-up (and from nowhere else)
  useEffect(() => {
    const onMessage = (e) => {
      const msg = e.data;
      if (e.origin !== DASHBOARD_ORIGIN || e.source !== frame.current?.contentWindow) return;
      if (msg?.from !== 'sports-club-dashboard') return;
      if (msg.type === 'ready') {
        setStatus('ready');
        frame.current.focus();
      } else if (msg.type === 'close') {
        closeRef.current({ home: msg.home === true });
      } else if (msg.type === 'open' && /^\/(?![/\\])/.test(msg.path)) {
        window.location.assign(DASHBOARD_URL + msg.path);
      } else if (msg.type === 'lang' && (msg.lang === 'en' || msg.lang === 'fi')) {
        i18n.changeLanguage(msg.lang);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [i18n]);

  useEffect(() => {
    if (status !== 'loading' || pointsHere) return undefined;
    const timer = setTimeout(() => setStatus('slow'), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [status, pointsHere]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[60] bg-navy/80 backdrop-blur-sm"
      // Until the box is shown, a click on the dark area closes the pop-up.
      // Afterwards the Dashboard handles those clicks (the see-through frame covers this).
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {!pointsHere && (
        <iframe
          ref={frame}
          src={src}
          title={label}
          className={`absolute inset-0 h-full w-full border-0 transition-opacity duration-200 ${status === 'ready' ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        />
      )}

      {status === 'loading' && !pointsHere && (
        <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center">
          <span aria-hidden="true" className="h-10 w-10 animate-spin rounded-full border-4 border-white/25 border-t-white" />
          <span className="sr-only">Loading</span>
        </div>
      )}

      {(status === 'slow' || pointsHere) && (
        <div className="absolute inset-x-3 top-1/2 mx-auto max-w-md -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl">
          {/* For developers, so in English only */}
          <p className="font-semibold">{pointsHere ? 'The login can’t open here.' : 'The login is taking long to load.'}</p>
          <p className="mt-2 text-sm text-gray-600">
            {pointsHere ? (
              <>This website is running at <b>{DASHBOARD_ORIGIN}</b>, where the Dashboard should be. Run the website on
                port 5173 and the Dashboard on 5174, or set VITE_DASHBOARD_URL (see src/lib/authLinks.js).</>
            ) : (
              <>Is the Dashboard running at <b>{DASHBOARD_ORIGIN}</b>? Start it with <code>cd Dashboard &amp;&amp; npm run dev</code>.</>
            )}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            {!pointsHere && <a href={src} className="btn-round">Open the login page</a>}
            <button type="button" onClick={() => onClose()} className="btn-round-ghost">{t('public.close')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
