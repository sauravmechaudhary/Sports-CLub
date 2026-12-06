// Public "About us" page. No login needed.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Section, SectionHead, LevelCards, InstructorList, FaqGrid, JoinBanner } from '../components/public/Sections.jsx';
import { CLUB, DISCIPLINES } from '../data/clubInfo.js';
import DisciplinePopup from '../components/public/DisciplinePopup.jsx';

export default function About() {
  const { t } = useTranslation();
  // Which art's pop-up is open (its number in DISCIPLINES), or null. Same pop-up as on the Home page.
  const [openArt, setOpenArt] = useState(null);

  return (
    <>
      {/* Header: same voice and text sizes as the Home page hero (Landing.jsx) */}
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-14 sm:px-6 md:py-20">
          <span className="kicker">{t('public.about.kicker')}</span>
          <h1 className="max-w-xl font-serif text-4xl font-semibold leading-tight sm:text-5xl lg:text-[3.6rem]">{t('public.about.title')}</h1>
          <p className="max-w-2xl text-lg leading-relaxed text-gray-500">{t('public.about.lead')}</p>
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

      {/* ---------- Instructors: navy blue band with white cards ---------- */}
      <section className="bg-brand py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 flex max-w-2xl flex-col gap-2">
            <span className="kicker text-pitch-500">{t('public.instructorsKicker')}</span>
            <h2 className="font-serif text-3xl font-semibold text-white sm:text-4xl">{t('public.about.instructorsTitle')}</h2>
          </div>
          {/* [&_p]:text-white/70 = small grey texts (loading, "1–4 of 6") become light so they can be read on navy */}
          <div className="[&_p]:text-white/70">
            <InstructorList wide />
          </div>
        </div>
      </section>

      <Section>
        <SectionHead kicker={t('public.faqKicker')} title={t('public.about.faqTitle')} />
        <FaqGrid />
      </Section>

      <JoinBanner title={t('public.about.bannerTitle')} text={t('public.about.bannerText')} showLogin={false} />

      {/* Pop-up with pictures and the description of one art (src/components/public/DisciplinePopup.jsx) */}
      {openArt !== null && <DisciplinePopup index={openArt} onChange={setOpenArt} onClose={() => setOpenArt(null)} />}
    </>
  );
}