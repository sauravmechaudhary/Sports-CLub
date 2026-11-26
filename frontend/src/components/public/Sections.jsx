// Building blocks shared by the public pages.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LevelBadge from '../LevelBadge.jsx';
import { LEVELS } from '../../lib/levels.js';
import { INSTRUCTORS, DISCIPLINES, initials } from '../../data/clubInfo.js';
import { useAuthLink } from '../../lib/authLinks.js';

// Small gold label + big serif title + optional text
export function SectionHead({ kicker, title, text }) {
  return (
    <div className="mb-8 flex max-w-2xl flex-col gap-2">
      <span className="kicker">{kicker}</span>
      <h2 className="font-serif text-3xl font-semibold sm:text-4xl">{title}</h2>
      {text && <p className="text-lg leading-relaxed text-gray-500">{text}</p>}
    </div>
  );
}

// A full-width band. alt = white background instead of the light grey page.
export function Section({ alt = false, children }) {
  return (
    <section className={`py-16 sm:py-20 ${alt ? 'bg-white' : ''}`}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">{children}</div>
    </section>
  );
}

// "What we teach": one card per discipline (list in src/data/clubInfo.js)
export function DisciplineGrid() {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {DISCIPLINES.map((key, i) => (
        <div key={key} className="flex items-center gap-3.5 rounded-2xl border border-line bg-white p-5">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-[#e8ecf4] text-sm font-bold text-brand">{i + 1}</span>
          <b className="text-[17px] leading-snug">{t(`public.disciplines.${key}`)}</b>
        </div>
      ))}
    </div>
  );
}


// One card per level: Beginner ... Advanced
export function LevelCards() {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3.5 sm:grid-cols-3">
      {LEVELS.map((level) => (
        <div key={level} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-5">
          <LevelBadge level={level} />
          <p className="text-[15px] leading-relaxed text-gray-500">{t(`public.levelText.${level}`)}</p>
        </div>
      ))}
    </div>
  );
}

// Instructor list. wide = cards (About us: 2 in a row on a phone, 4 on a computer), otherwise a stacked list (Home).
export function InstructorList({ wide = false }) {
  const { t } = useTranslation();
  return (
    <div className={wide ? 'grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4' : 'flex flex-col gap-3'}>
      {INSTRUCTORS.map((i) => (
        <div key={i.name} className={`flex gap-3.5 rounded-2xl border border-line bg-white ${wide ? 'flex-col p-4 sm:p-6' : 'items-center p-4'}`}>
          <span className={`grid flex-none place-items-center rounded-full bg-[#e8ecf4] font-bold text-brand ${wide ? 'h-12 w-12 text-lg sm:h-16 sm:w-16 sm:text-xl' : 'h-11 w-11'}`}>
            {initials(i.name)}
          </span>
          <span>
            <b className="block">{i.name}</b>
            <span className="text-sm text-gray-500">{t('public.teachesUpTo', { level: t(`levels.${i.maxLevel}`) })}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

// Three question cards
export function FaqGrid() {
  const { t } = useTranslation();
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {['sword', 'age', 'join'].map((key) => (
        <div key={key} className="rounded-2xl border border-line bg-white p-5">
          <h3 className="mb-2 font-semibold">{t(`public.faq.${key}.q`)}</h3>
          <p className="leading-relaxed text-gray-500">{t(`public.faq.${key}.a`)}</p>
        </div>
      ))}
    </div>
  );
}

// Navy rounded box with a big sentence and buttons, at the end of a page
export function JoinBanner({ title, text, showLogin = true }) {
  const { t } = useTranslation();
  const authLink = useAuthLink();
  return (
    <div className="mx-auto mb-16 max-w-6xl px-4 sm:mb-20 sm:px-6">
      <div className="flex flex-col gap-6 rounded-3xl bg-brand p-8 text-white sm:p-10 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-serif text-3xl font-semibold">{title}</h2>
          <p className="mt-2 text-white/80">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
                        <Link to={authLink('signup')} className="btn-round bg-white text-brand hover:bg-white/90">{t('public.join')}</Link>
          {showLogin && <Link to={authLink('login')} className="btn-round-ghost border-white/40 text-white hover:bg-white/10">{t('auth.login')}</Link>}
        </div>
      </div>
    </div>
  );
}
