// Public "About us" page. No login needed.
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { Section, SectionHead, LevelCards, InstructorList, FaqGrid, JoinBanner, DisciplineGrid } from '../components/public/Sections.jsx';import { CLUB } from '../data/clubInfo.js';

export default function About() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-14 sm:px-6 sm:py-16">
          <span className="kicker">{t('public.nav.about')}</span>
          <h1 className="max-w-2xl font-serif text-4xl font-semibold leading-tight sm:text-5xl">{t('public.about.title')}</h1>
          <p className="text-lg text-gray-500">{t('public.about.lead')}</p>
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
          </div>
          <div className="aspect-[4/3] rounded-3xl bg-navy bg-cover" style={{ backgroundImage: "url('/login-bg.avif')", backgroundPosition: '35% center' }} />
        </div>
      </Section>

      {/* ---------- What we teach ---------- */}
      <Section>
        <SectionHead kicker={t('public.teachKicker')} title={t('public.teachTitle')} text={t('public.teachText')} />
        <DisciplineGrid />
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
    </>
  );
}
