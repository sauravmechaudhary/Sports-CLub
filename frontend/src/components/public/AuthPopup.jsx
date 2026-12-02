// Login / Create account as a pop-up over the public pages.
//
// It opens when the address ends with ?auth=login or ?auth=signup, for example /about?auth=signup.
// Buttons get that address from useAuthLink():   <Link to={authLink('signup')}>Join the club</Link>
// Closes with "Back to home", the Esc key, or a click on the dark area around the box.
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Login from '../../pages/Login.jsx';
import LanguageSwitch from '../LanguageSwitch.jsx';

// Returns a function: authLink('login') or authLink('signup') -> same page, with the pop-up open
export function useAuthLink() {
  const location = useLocation();
  return (tab) => ({ pathname: location.pathname, search: `?auth=${tab}` });
}

export default function AuthPopup() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const tab = new URLSearchParams(location.search).get('auth'); // 'login' | 'signup' | null
  const open = tab === 'login' || tab === 'signup';

  // Close = stay on the same page, just remove ?auth=... from the address
  const close = () => navigate({ pathname: location.pathname, search: '' }, { replace: true });

  // While open: Esc closes it, and the page behind does not scroll
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(tab === 'signup' ? 'auth.signup' : 'auth.login')}
      className="fixed inset-0 z-[60] overflow-y-auto bg-navy/80 px-3 py-3 backdrop-blur-sm sm:px-4 sm:py-6"
      onClick={(e) => { if (e.target === e.currentTarget) close(); }} // click on the dark area
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-3 flex items-center justify-between sm:mb-4">
          <Link to="/" className="back-btn">← {t('public.backHome')}</Link>
          <span className="text-white"><LanguageSwitch dark /></span>
        </div>
        {/* key: switching between "login" and "signup" links starts the form fresh on the right tab */}
        <Login popup initialTab={tab} key={tab} />
      </div>
    </div>
  );
}
