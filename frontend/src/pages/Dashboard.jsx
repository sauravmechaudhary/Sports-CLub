// PLACEHOLDER: the page people land on after logging in (/dashboard).
// Replace this file with the real dashboard.
//
// Useful for the dashboard:
//   const { user, logout } = useAuth();
//   user.role  -> 'member' | 'instructor' | 'admin'   (show a different view for each)
//   user.name, user.email, user.level (1 Beginner ... 4 Master)
//   await api('/sessions')  -> trainings. All backend calls are listed in API.md
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import LanguageSwitch from '../components/LanguageSwitch.jsx';
import { Logo } from '../components/Logo.jsx';

export default function Dashboard() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      <header className="border-b border-line bg-white">
        <div className="flex h-16 items-center gap-3 px-3 sm:px-5">
          <Link to="/" className="flex items-center gap-2.5 font-display text-2xl font-bold uppercase tracking-wide">
            <Logo />{t('brand')}
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitch />
            <button type="button" onClick={handleLogout} className="btn-round-ghost px-4 py-2 text-sm">{t('nav.logout')}</button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-16">
        <span className="kicker">{t(`roles.${user.role}`)}</span>
        <h1 className="font-serif text-4xl font-semibold">{t('dashboard.hi', { name: user.name.split(' ')[0] })}</h1>
        <p className="text-lg text-gray-500">{t('dashboard.comingSoon')}</p>
      </main>
    </div>
  );
}