// Public Home page: the first thing visitors see. No login needed.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { Section, SectionHead, LevelCards, InstructorList, JoinBanner, DisciplineGrid } from '../components/public/Sections.jsx';import LevelBadge from '../components/LevelBadge.jsx';
import { WEEKLY_SCHEDULE, nextSession } from '../data/clubInfo.js';
import { locale, capitalize } from '../lib/dates.js';
import { useAuthLink } from '../components/public/AuthPopup.jsx';

export default function Landing() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const authLink = useAuthLink();
  const next = nextSession(1); // next Beginner training
  const dayName = (day) => capitalize(new Date(2026, 10, 1 + day).toLocaleDateString(locale(i18n.language), { weekday: 'long' })); // Nov 1 2026 is a Sunday

  return (
    <>
      {/* ---------- Hero: text left, photo card right ---------- */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:grid-cols-[1.05fr_1fr] md:py-20">
        <div className="flex flex-col gap-5">
          <span className="kicker">{t('public.home.kicker')}</span>
          <h1 className="font-serif text-4xl font-semibold leading-tight sm:text-5xl lg:text-[3.6rem]">{t('public.home.title')}</h1>
          <p className="max-w-xl text-lg leading-relaxed text-gray-500">{t('public.home.lead')}</p>
          <div className="flex flex-wrap gap-3">
            {user ? (
              <Link to="/dashboard" className="btn-round">{t('public.myPage')}</Link>
            ) : (
              <>
                <Link to={authLink('signup')} className="btn-round">{t('public.join')}</Link>
                <Link to={authLink('login')} className="btn-round-ghost">{t('auth.login')}</Link>
              </>
            )}
          </div>
        </div>

        <div className="rounded-3xl bg-white p-3 shadow-[0_24px_60px_rgba(20,26,43,0.12)]">
          <div className="aspect-[5/4] rounded-2xl bg-navy bg-cover" style={{ backgroundImage: "url('/login-bg.avif')", backgroundPosition: '30% center' }} />
          {next && (
            <div className="flex flex-col gap-1 px-2.5 pb-2 pt-4">
              <span className="kicker">{t('public.home.nextBeginner')}</span>
              <b className="text-lg">{dayName(next.day)} {next.start}–{next.end}</b>
              <span className="text-sm text-gray-500">{t('public.home.withInstructor', { name: next.instructor })}</span>
            </div>
          )}
        </div>
      </section>

      {/* ---------- What we teach ---------- */}
      <Section alt>
        <SectionHead kicker={t('public.teachKicker')} title={t('public.teachTitle')} text={t('public.teachText')} />
        <DisciplineGrid />
      </Section>

      {/* ---------- How it works ---------- */}      <Section>
        <SectionHead kicker={t('public.home.howKicker')} title={t('public.home.howTitle')} text={t('public.home.howText')} />
        <div className="grid gap-7 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="border-t-[3px] border-pitch-500 pt-4">
              <span className="text-sm font-bold text-pitch-600">0{n}</span>
              <h3 className="mb-2 mt-1.5 text-xl font-semibold">{t(`public.home.step${n}`)}</h3>
              <p className="leading-relaxed text-gray-500">{t(`public.home.step${n}Text`)}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ---------- Levels ---------- */}
      <Section alt>
        <SectionHead kicker={t('public.levelsKicker')} title={t('public.home.levelsTitle')} text={t('public.home.levelsText')} />
        <LevelCards />
      </Section>

      {/* ---------- Schedule + instructors ---------- */}
      <Section>
        <div className="grid items-start gap-12 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <SectionHead kicker={t('public.home.scheduleKicker')} title={t('public.home.scheduleTitle')} />
            <div className="overflow-x-auto">
              <table className="w-full text-[15px]">
                <thead>
                  <tr className="border-b-2 border-brand text-left text-xs uppercase tracking-wider text-gray-500">
                    <th className="px-3 py-2.5">{t('public.home.day')}</th><th className="px-3 py-2.5">{t('public.home.time')}</th><th className="px-3 py-2.5">{t('common.level')}</th>
                  </tr>
                </thead>
                <tbody>
                  {WEEKLY_SCHEDULE.map((s) => (
                    <tr key={`${s.day}-${s.start}`} className="border-b border-line">
                      <td className="whitespace-nowrap px-3 py-3">{dayName(s.day)}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">{s.start}–{s.end}</td>
                      <td className="whitespace-nowrap px-3 py-3"><LevelBadge level={s.level} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <SectionHead kicker={t('public.instructorsKicker')} title={t('public.home.instructorsTitle')} />
            <InstructorList />
          </div>
        </div>
      </Section>

      {!user && <JoinBanner title={t('public.home.bannerTitle')} text={t('public.home.bannerText')} />}
    </>
  );
}
