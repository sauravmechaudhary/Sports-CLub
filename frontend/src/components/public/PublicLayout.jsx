// Frame for the public pages (Home, About us, Contact us): top bar + side menu + page + footer.
//
// Top bar:   [☰ Menu] [Logo] ............... [EN/FI] [Log in] [Join the club]
// Side menu: slides in from the left when ☰ is clicked. Closes with ✕, Esc, a click outside, or choosing a page.
// Logged-in people see "My page" instead of "Log in" / "Join the club".
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.jsx';
import LanguageSwitch from '../LanguageSwitch.jsx';
import { Logo } from '../Logo.jsx';
import { CLUB } from '../../data/clubInfo.js';
import { useAuthLink } from '../../lib/authLinks.js';
import LoginPopup from './LoginPopup.jsx';

// Small line icons (stroke uses the text color)
const ICONS = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  about: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  contact: <path d="M4 5h16v12H8l-4 4z" />,
};
function Icon({ name, className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={`flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export default function PublicLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const authLink = useAuthLink();

  // Close the menu when the page changes
  useEffect(() => { setMenuOpen(false); }, [location.pathname, location.search]);

  // While the menu is open: Esc closes it, and the page behind does not scroll
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);
  
  // When moving to another page, start at the top of it
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const pages = [
    { to: '/', icon: 'home', label: t('public.nav.home') },
    { to: '/about', icon: 'about', label: t('public.nav.about') },
    { to: '/contact', icon: 'contact', label: t('public.nav.contact') },
  ];

  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      {/* ---------- Top bar ---------- */}
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="flex h-16 items-center gap-3 px-3 sm:gap-4 sm:px-5">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t('public.menu')}
            aria-expanded={menuOpen}
            aria-controls="side-menu"
            className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 font-semibold hover:bg-field"
          >
            <Icon name="menu" />
            <span className="hidden sm:inline">{t('public.menu')}</span>
          </button>

                    {/* Club name = Home button. On Home already, it scrolls back to the top. */}
          <Link to="/" onClick={toTop} className="flex items-center gap-2.5 whitespace-nowrap font-display text-xl font-bold uppercase tracking-wide hover:text-brand sm:text-2xl">
            <Logo />{t('brand')}
          </Link>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden sm:block"><LanguageSwitch /></span>
            {user ? (
              <Link to="/dashboard" className="btn-round px-4 py-2 text-sm sm:px-5 sm:text-base">{t('public.myPage')}</Link>
            ) : (
              <>
                <Link to={authLink('login')} className="hidden font-semibold sm:inline">{t('auth.login')}</Link>
                <Link to={authLink('signup')} className="btn-round px-4 py-2 text-sm sm:px-5 sm:text-base">{t('public.join')}</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ---------- Side menu ---------- */}
      {/* Dark layer behind the menu. Clicking it closes the menu. */}
      <div
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-navy/45 transition-opacity duration-300 ${menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <aside
        id="side-menu"
        aria-label={t('public.menu')}
        aria-hidden={!menuOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-[300px] max-w-[85vw] flex-col gap-1 bg-white px-3.5 pb-4 pt-3 transition-[transform,box-shadow] duration-300 motion-reduce:transition-none ${menuOpen ? 'translate-x-0 shadow-[20px_0_60px_rgba(0,0,0,0.25)]' : '-translate-x-full shadow-none'}`}
      >
        <div className="mb-3 flex h-12 items-center">
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            tabIndex={menuOpen ? 0 : -1}
            className="flex items-center gap-2 rounded-xl bg-brand px-3 py-2 font-semibold text-white hover:bg-ink"
          >
            <Icon name="close" />{t('public.close')}
          </button>
        </div>

        <nav className="flex flex-col gap-1">
          {pages.map((p) => (
            <NavLink
              key={p.to}
              to={p.to}
              end={p.to === '/'}
              tabIndex={menuOpen ? 0 : -1}
              className={({ isActive }) =>
                `flex items-center gap-3.5 rounded-xl px-3 py-3 text-[17px] font-semibold ${isActive ? 'bg-[#f1f4fa] text-brand' : 'text-ink hover:bg-field [&>svg]:text-pitch-600'}`}
            >
              <Icon name={p.icon} />{p.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5">
          {user ? (
            <Link to="/dashboard" tabIndex={menuOpen ? 0 : -1} className="btn-round w-full">{t('public.myPage')}</Link>
          ) : (
            <>
             <Link to={authLink('signup')} tabIndex={menuOpen ? 0 : -1} className="btn-round w-full">{t('public.join')}</Link>
              <Link to={authLink('login')} tabIndex={menuOpen ? 0 : -1} className="btn-round-ghost w-full">{t('auth.login')}</Link>
            </>
          )}
          <div className="self-start"><LanguageSwitch /></div>
        </div>
      </aside>

      <main><Outlet /></main>


      {/* ---------- Footer ---------- */}
      <footer className="border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-gray-500 sm:grid-cols-2 sm:px-6 md:grid-cols-4">
          <div>
                        <Link to="/" onClick={toTop} className="mb-2 flex items-center gap-2 font-display text-xl font-bold uppercase text-ink hover:text-brand"><Logo />{t('brand')}</Link>
            <p>{t('public.footer.about', { year: CLUB.founded })}</p>
          </div>
          <div><b className="footer-head">{t('contact.address')}</b>{CLUB.street}<br />{CLUB.city}</div>
          <div><b className="footer-head">{t('public.nav.contact')}</b>{CLUB.email}<br />{CLUB.phone}</div>
          <div><b className="footer-head">{t('contact.hours')}</b>{t('contact.hoursValue')}</div>
        </div>
        <p className="mx-auto max-w-6xl px-4 pb-8 text-xs text-gray-400 sm:px-6">© {new Date().getFullYear()} {t('brand')}</p>
      </footer>

      {/* Log in / Join the club pop-up (opens with ?auth=login or ?auth=signup) */}
      <LoginPopup />
    </div>
  );
}
