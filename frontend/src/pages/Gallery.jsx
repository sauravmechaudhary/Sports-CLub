// Public "Gallery" page: photos and videos of club events and trainings.
// Combines static Gallery items with published browser-local media.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GALLERY } from '../data/gallery.js';
import { usePublishedGallery } from '../hooks/usePublishedGallery.js';
import LocalGalleryMedia from '../components/public/LocalGalleryMedia.jsx';

import GalleryLightbox from '../components/public/GalleryLightbox.jsx';
import GalleryVideoLightbox from '../components/public/GalleryVideoLightbox.jsx';
import { isYouTubeVideoId } from '../lib/youtubeVideo.js';

const TEXT = {
  en: {
    kicker: 'Gallery',
    title: 'Life at the club',
    lead: 'Photos and videos from our trainings, tournaments and club events.',
    all: 'All',
    events: 'Events',
    training: 'Trainings',
    videos: 'Videos',
    eventVideos: 'Event videos',
    trainingVideos: 'Training videos',
    noEventVideos: 'No event videos yet.',
    noTrainingVideos: 'No training videos yet.',
    soonTitle: 'Photos and videos are coming soon',
    soonText: 'We are collecting pictures from our trainings and events. Check back later!',
    empty: 'Nothing in this category yet.',
    loading: 'Loading gallery...',
    unavailable: 'Local gallery media is temporarily unavailable.',
    localNotice: 'Local demonstration: uploaded media is visible only in this browser profile.',
    photo: 'Gallery photo',
    enlarge: 'Enlarge photo',
    video: 'Gallery video',
    openVideo: 'Open video player',
    playVideo: 'Play video',
    mediaUnavailable: 'Media preview is unavailable.',
  },
  fi: {
    kicker: 'Galleria',
    title: 'Elämää seurassa',
    lead: 'Kuvia ja videoita treeneistämme, turnauksistamme ja seuran tapahtumista.',
    all: 'Kaikki',
    events: 'Tapahtumat',
    training: 'Treenit',
    videos: 'Videot',
    eventVideos: 'Tapahtumavideot',
    trainingVideos: 'Treenivideot',
    noEventVideos: 'Ei vielä tapahtumavideoita.',
    noTrainingVideos: 'Ei vielä treenivideoita.',
    soonTitle: 'Kuvat ja videot tulossa pian',
    soonText: 'Keräämme kuvia treeneistä ja tapahtumista. Käy katsomassa myöhemmin!',
    empty: 'Tässä kategoriassa ei ole vielä mitään.',
    loading: 'Ladataan galleriaa...',
    unavailable: 'Gallerian paikallinen media ei ole tilapäisesti käytettävissä.',
    localNotice: 'Paikallinen esittelyversio: ladattu media näkyy vain tässä selainprofiilissa.',
    photo: 'Galleriakuva',
    enlarge: 'Suurenna kuva',
    video: 'Galleriavideo',
    openVideo: 'Avaa videosoitin',
    playVideo: 'Toista video',
    mediaUnavailable: 'Median esikatselu ei ole käytettävissä.',
  },
};

const FILTERS = ['all', 'events', 'training', 'videos'];

export default function Gallery() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('fi') ? 'fi' : 'en';
  const T = TEXT[lang];
  const [filter, setFilter] = useState('all');
  const [activePhoto, setActivePhoto] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);

  // Items that match the chosen filter button
  const { items: localItems, loading, error } = usePublishedGallery();
  const gallery = [...localItems, ...GALLERY];

  const items = gallery.filter((item) =>
    filter === 'all' ? true : filter === 'videos' ? item.type === 'video' : item.category === filter
  );

  const photos = items.filter((item) => item.type === 'photo');
  const activeIndex = photos.findIndex(
    (item) => (item.id || item.src) === activePhoto
  );

  useEffect(() => {
    if (activePhoto !== null && activeIndex < 0) {
      setActivePhoto(null);
    }
  }, [activePhoto, activeIndex]);

  // Video navigation is grouped by category.
  // Use published gallery media so category transitions
  // also work when a category filter is selected.
  const allVideos = gallery.filter(
    (item) => item.type === 'video'
  );

  const selectedVideo = allVideos.find(
    (item) => (item.id || item.youtube || item.src) === activeVideo
  );

  const activeVideoCategory = selectedVideo?.category;

  const videos = allVideos.filter(
    (item) => item.category === activeVideoCategory
  );

  const nextVideoCategory =
    activeVideoCategory === 'events' ? 'training' : 'events';

  const nextCategoryVideos = allVideos.filter(
    (item) => item.category === nextVideoCategory
  );

  const activeVideoIndex = videos.findIndex(
    (item) => (item.id || item.youtube || item.src) === activeVideo
  );

  function switchVideoCategory() {
    const firstVideo = nextCategoryVideos[0];

    if (!firstVideo) return;

    setActiveVideo(
      firstVideo.id || firstVideo.youtube || firstVideo.src
    );
  }

  useEffect(() => {
    if (activeVideo !== null && activeVideoIndex < 0) {
      setActiveVideo(null);
    }
  }, [activeVideo, activeVideoIndex]);

  function renderMediaCard(item) {
    return (
      <figure key={item.id || item.src || item.youtube} className="overflow-hidden rounded-2xl border border-line bg-white">
        {item.type === 'photo' ? (
          <button
            type="button"
            onClick={() => setActivePhoto(item.id || item.src)}
            aria-label={`${T.enlarge}: ${item.caption?.[lang] || item.caption?.[lang === 'en' ? 'fi' : 'en'] || T.photo}`}
            title={T.enlarge}
            className="group relative block w-full cursor-zoom-in overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-brand"
          >
            {item.blob instanceof Blob ? (
              <LocalGalleryMedia
                item={item}
                caption={item.caption?.[lang] || item.caption?.[lang === 'en' ? 'fi' : 'en'] || ''}
                T={T}
              />
            ) : (
              <img
                src={item.src}
                alt={item.caption?.[lang] || item.caption?.[lang === 'en' ? 'fi' : 'en'] || T.photo}
                className="aspect-[4/3] w-full object-cover"
                loading="lazy"
              />
            )}

            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white transition group-hover:bg-black/80"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
                <path d="M3 16v3a2 2 0 0 0 2 2h3" />
              </svg>
            </span>
          </button>
        ) : item.type === 'video' ? (
          <button
            type="button"
            onClick={() => setActiveVideo(item.id || item.youtube || item.src)}
            aria-label={`${T.openVideo}: ${item.caption?.[lang] || item.caption?.[lang === 'en' ? 'fi' : 'en'] || T.video}`}
            title={T.openVideo}
            className="group relative block aspect-video w-full overflow-hidden bg-black text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-brand"
          >
            {isYouTubeVideoId(item.youtube) && (
              <img
                src={`https://i.ytimg.com/vi/${item.youtube}/hqdefault.jpg`}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.style.visibility = 'hidden';
                }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}

            <span className="absolute inset-0 bg-black/20 transition group-hover:bg-black/35" />

            <span className="absolute inset-0 flex flex-col items-center justify-center gap-3">
              <span className="grid h-16 w-16 place-items-center rounded-full bg-black/70 transition group-hover:scale-110 group-hover:bg-black/90">
                <svg
                  width="30"
                  height="30"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>

              <span className="rounded-full bg-black/70 px-4 py-1.5 text-sm font-semibold">
                {T.playVideo}
              </span>
            </span>

            <span
              aria-hidden="true"
              className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-black/60"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
                <path d="M3 16v3a2 2 0 0 0 2 2h3" />
              </svg>
            </span>
          </button>
        ) : (
          <img src={item.src} alt={item.caption?.[lang] || ''} className="aspect-[4/3] w-full object-cover" loading="lazy" />
        )}
        {(item.caption?.[lang] || item.caption?.[lang === 'en' ? 'fi' : 'en']) && (
          <figcaption className="px-4 py-3 text-sm font-semibold">
            {item.caption?.[lang] || item.caption?.[lang === 'en' ? 'fi' : 'en']}
          </figcaption>
        )}
      </figure>
    );
  }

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
        {localItems.length > 0 && (
          <p className="mb-6 rounded-xl border border-line bg-white px-4 py-3 text-sm text-gray-500">
            {T.localNotice}
          </p>
        )}

        {error && (
          <p role="status" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {T.unavailable}
          </p>
        )}

        {loading && gallery.length === 0 ? (
          <p role="status" className="text-center text-gray-500">
            {T.loading}
          </p>
        ) : gallery.length === 0 ? (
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
            {filter === 'videos' ? (
              <div className="grid items-start gap-8 md:grid-cols-2">
                {['events', 'training'].map((category) => {
                  const categoryVideos = items.filter(
                    (item) => item.category === category
                  );

                  return (
                    <section key={category} className="min-w-0">
                      <h2 className="mb-4 font-serif text-2xl font-semibold">
                        {category === 'events'
                          ? T.eventVideos
                          : T.trainingVideos}
                      </h2>

                      {categoryVideos.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-line bg-white px-4 py-12 text-center text-sm text-gray-500">
                          {category === 'events'
                            ? T.noEventVideos
                            : T.noTrainingVideos}
                        </div>
                      ) : (
                        <div className="grid gap-4">
                          {categoryVideos.map(renderMediaCard)}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : items.length === 0 ? (
              <p className="text-gray-500">{T.empty}</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map(renderMediaCard)}
              </div>
            )}
          </>
        )}
      </section>

      {activeVideoIndex >= 0 && (
        <GalleryVideoLightbox
          videos={videos}
          activeIndex={activeVideoIndex}
          category={activeVideoCategory}
          nextCategory={nextVideoCategory}
          nextCategoryCount={nextCategoryVideos.length}
          onCategoryChange={switchVideoCategory}
          lang={lang}
          onClose={() => setActiveVideo(null)}
          onChange={(index) => {
            const nextVideo = videos[index];

            if (nextVideo) {
              setActiveVideo(
                nextVideo.id || nextVideo.youtube || nextVideo.src
              );
            }
          }}
        />
      )}

      {activeIndex >= 0 && (
        <GalleryLightbox
          photos={photos}
          activeIndex={activeIndex}
          lang={lang}
          onClose={() => setActivePhoto(null)}
          onChange={(index) => {
            const nextPhoto = photos[index];
            if (nextPhoto) {
              setActivePhoto(nextPhoto.id || nextPhoto.src);
            }
          }}
        />
      )}
    </>
  );
}