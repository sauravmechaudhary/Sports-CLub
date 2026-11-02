import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import LanguageSwitch from './LanguageSwitch.jsx';

export function Logo() {
  return <span className="relative h-6 w-6 flex-none rounded-full border-[3px] border-pitch-500 after:absolute after:inset-y-[-3px] after:left-1/2 after:w-[3px] after:-translate-x-1/2 after:bg-pitch-500" />;
}

export default function Navbar() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const links = [
    { to: '/dashboard', label: t('nav.myPage') },
    { to: '/calendar', label: t('nav.calendar') },
    { to: '/account', label: t('nav.account') },
  ];
  if (user?.role === 'admin') links.push({ to: '/admin', label: t('nav.admin') });

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-10 bg-ink text-field">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-2.5">
        {/* Logo goes back to the public Home page */}
                <Link to="/" className="flex items-center gap-2.5 font-display text-2xl font-bold uppercase tracking-wide hover:text-pitch-500">
          <Logo />{t('brand')}
        </Link>
        <nav className="order-3 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto md:flex-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-md px-3 py-2 font-semibold ${isActive ? 'opacity-100 shadow-[inset_0_-3px_0_#c8a45c]' : 'opacity-70 hover:bg-white/10 hover:opacity-100'}`}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm opacity-80 lg:inline">{user?.name} · {t(`roles.${user?.role}`)}</span>
          <LanguageSwitch dark />
          <button type="button" onClick={handleLogout} className="text-sm underline">{t('nav.logout')}</button>
        </div>
      </div>
    </header>
  );
}
