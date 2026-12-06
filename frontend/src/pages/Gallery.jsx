// Public "Gallery" page: photos and videos of club events and trainings.
// The list of items is in src/data/gallery.js. While it is empty, the page shows "coming soon".
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GALLERY } from '../data/gallery.js';

const TEXT = {
  en: {
    kicker: 'Gallery',
    title: 'Life at the club',
    lead: 'Photos and videos from our trainings, tournaments and club events.',
    all: 'All',
    events: 'Events',
    training: 'Trainings',
    videos: 'Videos',
    soonTitle: 'Photos and videos are coming soon',
    soonText: 'We are collecting pictures from our trainings and events. Check back later!',
    empty: 'Nothing in this category yet.',
  },
  fi: {
    kicker: 'Galleria',
    title: 'Elämää seurassa',
    lead: 'Kuvia ja videoita treeneistämme, turnauksistamme ja seuran tapahtumista.',
    all: 'Kaikki',
    events: 'Tapahtumat',
    training: 'Treenit',
    videos: 'Videot',
    soonTitle: 'Kuvat ja videot tulossa pian',
    soonText: 'Keräämme kuvia treeneistä ja tapahtumista. Käy katsomassa myöhemmin!',
    empty: 'Tässä kategoriassa ei ole vielä mitään.',
  },
};

const FILTERS = ['all', 'events', 'training', 'videos'];

export default function Gallery() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('fi') ? 'fi' : 'en';
  const T = TEXT[lang];
  const [filter, setFilter] = useState('all');

  // Items that match the chosen filter button
  const items = GALLERY.filter((item) =>
    filter === 'all' ? true : filter === 'videos' ? item.type === 'video' : item.category === filter
  );

  return (
    <>
      {/* Header: same style as About us */}
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-14 sm:px-6 md:py-20">
          <span className="kicker">{T.kicker}</span>
          <h1 className="max-w-xl font-serif text-4xl font-semibold leading-tight sm:text-5xl lg:text-[3.6rem]">{T.title}</h1>
          <p className="max-w-2xl text-lg leading-relaxed text-gray-500">{T.lead}</p>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-16">
        {GALLERY.length === 0 ? (
          /* ---------- Empty: "coming soon" ---------- */
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-line bg-white px-6 py-16 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-[#f6efe2] text-3xl">📷</span>
            <h2 className="font-serif text-2xl font-semibold sm:text-3xl">{T.soonTitle}</h2>
            <p className="max-w-md text-gray-500">{T.soonText}</p>
          </div>
        ) : (
          <>
            {/* ---------- Filter buttons ---------- */}
            <div className="mb-8 flex flex-wrap gap-2">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  aria-pressed={filter === f}
                  className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
                    filter === f ? 'border-brand bg-brand text-white' : 'border-line bg-white text-brand hover:border-brand'
                  }`}
                >
                  {T[f]}
                </button>
              ))}
            </div>

            {/* ---------- Grid of photos and videos ---------- */}
            {items.length === 0 ? (
              <p className="text-gray-500">{T.empty}</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <figure key={item.src || item.youtube} className="overflow-hidden rounded-2xl border border-line bg-white">
                    {item.type === 'video' ? (
                      <iframe
                        className="aspect-video w-full"
                        src={`https://www.youtube-nocookie.com/embed/${item.youtube}`}
                        title={item.caption?.[lang] || 'Video'}
                        allowFullScreen
                        loading="lazy"
                      />
                    ) : (
                      <img src={item.src} alt={item.caption?.[lang] || ''} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                    )}
                    {item.caption && <figcaption className="px-4 py-3 text-sm font-semibold">{item.caption[lang]}</figcaption>}
                  </figure>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}