// Building blocks shared by the public pages.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import LevelBadge from '../LevelBadge.jsx';
import { LEVELS } from '../../lib/levels.js';
import { DISCIPLINES, initials } from '../../data/clubInfo.js';
import { useAuthLink } from '../../lib/authLinks.js';
import { publicApi as api } from '../../lib/publicApi.js';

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

// "What we teach": one card per discipline.
export function DisciplineGrid() {
  const { t } = useTranslation();

  return (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {DISCIPLINES.map((key, i) => (
        <div
          key={key}
          className="flex items-center gap-3.5 rounded-2xl border border-line bg-white p-5"
        >
          <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-[#e8ecf4] text-sm font-bold text-brand">
            {i + 1}
          </span>
          <b className="text-[17px] leading-snug">
            {t(`public.disciplines.${key}`)}
          </b>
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
        <div
          key={level}
          className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-5"
        >
          <LevelBadge level={level} />
          <p className="text-[15px] leading-relaxed text-gray-500">
            {t(`public.levelText.${level}`)}
          </p>
        </div>
      ))}
    </div>
  );
}

// Round picture of an instructor (photo, or initials if there is no photo).
// ring = gold ring around it (used on the hovered card).
function Avatar({ instructor, name, wide, ring = false }) {
  return (
    <span
      className={`grid flex-none place-items-center overflow-hidden rounded-full bg-[#e8ecf4] font-bold text-brand ${
        wide ? 'h-24 w-24 text-2xl sm:h-28 sm:w-28 sm:text-3xl' : 'h-16 w-16 text-xl'
      } ${ring ? 'ring-[3px] ring-pitch-500 ring-offset-4 ring-offset-white' : ''}`}
    >
      {instructor.avatarUrl ? (
        <img src={instructor.avatarUrl} alt={name} className="h-full w-full rounded-full object-cover" loading="lazy" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

// Instructor list.
// wide = cards (About us: 2 in a row on a phone, 4 on a computer),
// otherwise a stacked list (Home).
export function InstructorList({ wide = false }) {
  const { t, i18n } = useTranslation();

  const [instructors, setInstructors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const getPageSize = () =>
    !wide ? 2 :
    window.innerWidth >= 1024 ? 4 :
    window.innerWidth >= 640 ? 2 : 1;

  const [pageSize, setPageSize] = useState(getPageSize);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touchStart, setTouchStart] = useState(null);

  // The list moves 1 instructor at a time.
  // "page" = number of the first instructor that is visible.
  const pageCount = Math.max(1, instructors.length - pageSize + 1);
  const currentPage = Math.min(page, Math.max(0, pageCount - 1));

  function movePage(direction) {
    if (pageCount <= 1) return;
    setPage(previous =>
      (Math.min(previous, pageCount - 1) + direction + pageCount) % pageCount
    );
  }

  useEffect(() => {
    function resize() {
      setPageSize(getPageSize());
      setPage(0);
    }

    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    const preference = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    function changed(event) {
      setPaused(event.matches);
    }

    preference.addEventListener('change', changed);
    return () => preference.removeEventListener('change', changed);
  }, []);

  useEffect(() => {
    if (paused || hovered || focused || touchStart !== null || pageCount <= 1) return;

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setPage(previous =>
          (Math.min(previous, pageCount - 1) + 1) % pageCount
        );
      }
    }, 5000);

    return () => window.clearInterval(timer);
  }, [paused, hovered, focused, touchStart, pageCount, currentPage]);

  useEffect(() => {
    let active = true;

    async function loadInstructors() {
      try {
        const result = await api('/public/instructors');

        if (active) {
          setInstructors(result?.instructors || []);
          setFailed(false);
        }
      } catch (error) {
        console.error('Loading public instructors failed:', error);

        if (active) {
          setFailed(true);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInstructors();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <p className="text-sm text-gray-500">
        {t('public.instructorsLoading', 'Loading instructors...')}
      </p>
    );
  }

  if (failed) {
    return (
      <p className="text-sm text-gray-500">
        {t(
          'public.instructorsUnavailable',
          'Instructors are temporarily unavailable.'
        )}
      </p>
    );
  }

  if (instructors.length === 0) {
    return (
      <p className="text-sm text-gray-500">
        {t('public.noPublicInstructors', 'No instructors are currently listed.')}
      </p>
    );
  }

  const isFinnish = i18n.language.startsWith('fi');

  // Home list shows only the visible ones. About us shows all of them
  // on one long strip that slides left/right (see below).
  const visibleInstructors = wide
    ? instructors
    : instructors.slice(currentPage, currentPage + pageSize);

  return (
    <div
      role="region"
      aria-label={t('public.instructorCarousel')}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false);
        }
      }}
      onTouchStart={(event) => {
        setTouchStart(event.touches[0].clientX);
      }}
      onTouchCancel={() => setTouchStart(null)}
      onTouchEnd={(event) => {
        if (touchStart === null) return;

        const distance =
          touchStart - event.changedTouches[0].clientX;

        if (Math.abs(distance) > 50) {
          movePage(distance > 0 ? 1 : -1);
        }

        setTouchStart(null);
      }}
    >
    {/* Window: hides the cards that are outside it on the left and right.
        overflowX "clip" (not "hidden") lets the bigger hover card still show below. */}
    <div className={wide ? '-mx-3 px-3' : ''} style={wide ? { overflowX: 'clip', overflowY: 'visible' } : undefined}>
    <div
      aria-live={paused || hovered || focused || touchStart !== null ? 'polite' : 'off'}
      className={wide ? 'flex gap-4 transition-transform duration-500 ease-out motion-reduce:transition-none' : 'flex flex-col gap-3'}
      // Slide the strip: move it left by one card width (+ the 1rem gap) per step
      style={wide ? { transform: `translateX(calc(-${currentPage} * (100% + 1rem) / ${pageSize}))` } : undefined}
    >
      {visibleInstructors.map((instructor, index) => {
        // Is this card inside the window right now?
        const inView = index >= currentPage && index < currentPage + pageSize;
        const name = `${instructor.firstName} ${instructor.lastName}`;

        const biography = isFinnish
          ? instructor.bioFi || instructor.bioEn
          : instructor.bioEn || instructor.bioFi;

        // Home page: simple stacked list (unchanged)
        if (!wide) {
          return (
            <div key={instructor.id} className="flex items-start gap-3.5 rounded-2xl border border-line bg-white p-4">
              <Avatar instructor={instructor} name={name} wide={false} />
              <span className="min-w-0">
                <b className="block text-base">{name}</b>
                {/* Only the first 3 lines of the text, ending with "…" */}
                {biography && (
                  <span
                    className="mt-1.5 block break-words text-sm leading-relaxed text-gray-500"
                    style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {biography}
                  </span>
                )}
              </span>
            </div>
          );
        }

        // About us: card that grows and shows details when the mouse is over it
        // (or when it is tapped on a phone / reached with the Tab key).
        return (
          <div
            key={instructor.id}
            tabIndex={inView ? 0 : -1}
            aria-hidden={!inView}
            className="group relative shrink-0 outline-none"
            // Card width: the window width shared by pageSize cards (minus the gaps)
            style={{ flexBasis: `calc((100% - ${pageSize - 1}rem) / ${pageSize})` }}
          >
            {/* Normal card (keeps its place in the grid) */}
            <div className="flex h-full flex-col items-center gap-3.5 rounded-2xl border border-line bg-white p-5 text-center sm:p-6">
              <Avatar instructor={instructor} name={name} wide />
              <span className="min-w-0">
                <b className="block text-lg">{name}</b>
                {biography && (
                  <span
                    className="mt-2 block break-words text-sm leading-relaxed text-gray-500"
                    style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {biography}
                  </span>
                )}
              </span>
            </div>

            {/* Bigger card with all details. It lies on top of the normal card,
                so the page below does not jump. Hidden until hover / tap. */}
            <div className="pointer-events-none invisible absolute inset-x-0 top-0 z-20 flex origin-top scale-95 flex-col items-center gap-3.5 rounded-2xl border-2 border-pitch-500 bg-white p-5 text-center opacity-0 shadow-2xl transition duration-200 group-hover:pointer-events-auto group-hover:visible group-hover:scale-[1.08] group-hover:opacity-100 group-focus:pointer-events-auto group-focus:visible group-focus:scale-[1.08] group-focus:opacity-100 sm:p-6">
              <Avatar instructor={instructor} name={name} wide ring />
              <span className="min-w-0">
                <b className="block text-lg">{name}</b>
                <span className="mt-1 block text-[11px] font-bold uppercase tracking-[0.12em] text-pitch-600">
                  {isFinnish ? 'Ohjaaja' : 'Instructor'}
                </span>
                {instructor.level && <span className="mt-2 flex justify-center"><LevelBadge level={instructor.level} /></span>}
                {biography && <span className="mt-2 block break-words text-sm leading-relaxed text-gray-500">{biography}</span>}
              </span>

              {/* Extra details: shown only if the backend sends them */}
              {Array.isArray(instructor.disciplines) && instructor.disciplines.length > 0 && (
                <span className="flex flex-wrap justify-center gap-1.5">
                  {instructor.disciplines.map((d) => (
                    <span key={d} className="rounded-full bg-[#f6efe2] px-2.5 py-0.5 text-xs font-semibold text-[#6e4f1c]">
                      {t(`public.disciplines.${d}`, d)}
                    </span>
                  ))}
                </span>
              )}
              {instructor.email && (
                <span className="w-full border-t border-line pt-3 text-sm">
                  <span className="text-gray-500">{isFinnish ? 'Sähköposti' : 'Email'}: </span>
                  <a href={`mailto:${instructor.email}`} className="font-semibold text-ink hover:underline">{instructor.email}</a>
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
    </div>

    {pageCount > 1 && (
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">

        <button
          type="button"
          aria-label={t('public.previousInstructors')}
          onClick={() => {
            movePage(-1);
          }}
          className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-xl text-brand hover:bg-[#e8ecf4]"
        >
          <span aria-hidden="true">‹</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-1">
          {Array.from({ length: pageCount }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-label={t('public.instructorPage', {
                page: index + 1,
                total: pageCount
              })}
              aria-current={currentPage === index ? 'true' : undefined}
              onClick={() => {
                setPage(index);
              }}
              className="grid h-8 w-8 place-items-center rounded-full"
            >
              <span
                className={`h-2.5 rounded-full transition-all motion-reduce:transition-none ${
                  currentPage === index
                    ? 'w-5 bg-[#c6a354]'
                    : 'w-2.5 bg-gray-300'
                }`}
              />
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-label={t('public.nextInstructors')}
          onClick={() => {
            movePage(1);
          }}
          className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-xl text-brand hover:bg-[#e8ecf4]"
        >
          <span aria-hidden="true">›</span>
        </button>

        <p className="w-full text-center text-xs text-gray-500">
          {t('public.instructorRange', {
            first: currentPage + 1,
            last: Math.min(
              currentPage + pageSize,
              instructors.length
            ),
            total: instructors.length
          })}
        </p>

      </div>
    )}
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
          <p className="leading-relaxed text-gray-500">
            {t(`public.faq.${key}.a`)}
          </p>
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
          <Link
            to={authLink('signup')}
            className="btn-round bg-white text-brand hover:bg-white/90"
          >
            {t('public.join')}
          </Link>

          {showLogin && (
            <Link
              to={authLink('login')}
              className="btn-round-ghost border-white/40 text-white hover:bg-white/10"
            >
              {t('auth.login')}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
