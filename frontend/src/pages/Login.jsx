// PLACEHOLDER: the login / create account page (/login).
// Replace this file with the real login page.
//
// Good to know for the real page:
//   /login?tab=signup  -> the "Join the club" buttons use this, so open on "Create account"
//   const { login, signup, user } = useAuth();   (src/context/AuthContext.jsx)
//   After a successful login, go to /dashboard. Use useAuth() so the rest of the site knows who is logged in.
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import LanguageSwitch from '../components/LanguageSwitch.jsx';
import { Logo } from '../components/Logo.jsx';

export default function Login() {
  const { t } = useTranslation();
  const { user } = useAuth();

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      <header className="border-b border-line bg-white">
        <div className="flex h-16 items-center gap-3 px-3 sm:px-5">
          <Link to="/" className="flex items-center gap-2.5 font-display text-2xl font-bold uppercase tracking-wide">
            <Logo />{t('brand')}
          </Link>
          <div className="ml-auto"><LanguageSwitch /></div>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-16">
        <span className="kicker">{t('auth.login')}</span>
        <h1 className="font-serif text-4xl font-semibold">{t('loginPage.title')}</h1>
        <p className="text-lg text-gray-500">{t('loginPage.comingSoon')}</p>
        <div><Link to="/" className="btn-round-ghost">← {t('public.backHome')}</Link></div>
      </main>
    </div>
  );
}