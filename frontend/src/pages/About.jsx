// Public "About us" page. No login needed.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { Section, SectionHead, LevelCards, InstructorList, FaqGrid, JoinBanner } from '../components/public/Sections.jsx';
import { CLUB, DISCIPLINES, INSTRUCTORS } from '../data/clubInfo.js';
import { LEVELS } from '../lib/levels.js';
import DisciplinePopup from '../components/public/DisciplinePopup.jsx';

export default function About() {
  const { t } = useTranslation();
  const { user } = useAuth();
  // Which art's pop-up is open (its number in DISCIPLINES), or null. Same pop-up as on the Home page.
  const [openArt, setOpenArt] = useState(null);

  // Number cards in the header. The numbers come from the data files, so they stay correct.
  const stats = [
    { value: DISCIPLINES.length, label: t('public.about.stats.disciplines') },
    { value: LEVELS.length, label: t('public.about.stats.levels') },
    { value: INSTRUCTORS.length, label: t('public.about.stats.instructors') },
    { value: CLUB.founded, label: t('public.about.stats.founded') },
  ];

  return (
    <>
      {/* ---------- Header: title left, club numbers right ---------- */}
      <header className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-16 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-3">
            <span className="kicker">{t('public.nav.about')}</span>
            <h1 className="max-w-2xl font-serif text-4xl font-semibold leading-tight sm:text-5xl">{t('public.about.title')}</h1>
            <p className="max-w-xl text-lg text-gray-500">{t('public.about.lead')}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse rounded-2xl border border-line bg-[#f6f7f9] px-5 py-4">
                <dt className="mt-1.5 text-sm font-semibold uppercase tracking-wider text-gray-500">{s.label}</dt>
                <dd className="font-serif text-4xl font-semibold leading-none text-brand tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      {/* ---------- Story + photo ---------- */}
      <Section>
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <SectionHead kicker={t('public.about.storyKicker', { year: CLUB.founded })} title={t('public.about.storyTitle')} />
            <div className="flex flex-col gap-4 text-[17px] leading-relaxed text-gray-500">
              <p>{t('public.about.story1', { year: CLUB.founded })}</p>
              <p>{t('public.about.story2')}</p>
            </div>
            {/* The 7 arts as tags (list in src/data/clubInfo.js). Click one to read about it in the pop-up. */}
            <div className="mt-6 flex flex-col gap-2.5">
              <span className="kicker">{t('public.about.artsLabel')}</span>
              <ul className="flex flex-wrap gap-2">
                {DISCIPLINES.map((key, i) => (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => setOpenArt(i)}
                      aria-haspopup="dialog"
                      className="group inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-semibold text-brand transition hover:border-brand hover:bg-brand hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-pitch-500"
                    >
                      {t(`public.disciplines.${key}`)}
                      <span aria-hidden="true" className="text-pitch-600 transition group-hover:translate-x-0.5 group-hover:text-pitch-500">→</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-gray-500">{t('public.about.artsHint')}</p>
            </div>
          </div>
          <div className="aspect-[4/3] rounded-3xl bg-navy bg-cover" style={{ backgroundImage: "url('/login-bg.avif')", backgroundPosition: '35% center' }} />
        </div>
      </Section>

      {/* ---------- Values ---------- */}      
      <Section alt>
        <SectionHead kicker={t('public.about.valuesKicker')} title={t('public.about.valuesTitle')} />
        <div className="grid gap-7 md:grid-cols-3">
          {['safety', 'respect', 'steps'].map((key) => (
            <div key={key} className="border-t-[3px] border-pitch-500 pt-4">
              <h3 className="mb-2 text-xl font-semibold">{t(`public.about.values.${key}.title`)}</h3>
              <p className="leading-relaxed text-gray-500">{t(`public.about.values.${key}.text`)}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section>
        <SectionHead kicker={t('public.about.levelsKicker')} title={t('public.about.levelsTitle')} text={t('public.about.levelsText')} />
        <LevelCards />
      </Section>

      <Section alt>
        <SectionHead kicker={t('public.instructorsKicker')} title={t('public.about.instructorsTitle')} />
        <InstructorList wide />
      </Section>

      <Section>
        <SectionHead kicker={t('public.faqKicker')} title={t('public.about.faqTitle')} />
        <FaqGrid />
      </Section>

      {!user && <JoinBanner title={t('public.about.bannerTitle')} text={t('public.about.bannerText')} showLogin={false} />}

      {/* Pop-up with pictures and the description of one art (src/components/public/DisciplinePopup.jsx) */}
      {openArt !== null && <DisciplinePopup index={openArt} onChange={setOpenArt} onClose={() => setOpenArt(null)} />}
    </>
  );
}
