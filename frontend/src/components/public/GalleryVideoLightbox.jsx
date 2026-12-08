import { useEffect, useRef, useState } from 'react';
import { getYouTubeEmbedUrl } from '../../lib/youtubeVideo.js';
import GalleryYouTubePlayer from './GalleryYouTubePlayer.jsx';

const TEXT = {
  en: {
    viewer: 'Video viewer',
    events: 'Event videos',
    training: 'Training videos',
    eventsFinished: 'End of event videos',
    trainingFinished: 'End of training videos',
    continueEvents: 'Continue to event videos',
    continueTraining: 'Continue to training videos',
    eventsMessage: 'You have reached the end of the event videos. Would you like to continue to training videos?',
    trainingMessage: 'You have reached the end of the training videos. Would you like to continue to event videos?',
    noMoreVideos: 'There are no videos in the other category yet.',
    backToVideo: 'Back to current video',
    backToGallery: 'Back to gallery',
    close: 'Close video viewer',
    previous: 'Previous video',
    next: 'Next video',
    video: 'Gallery video',
    loading: 'Loading video...',
    unavailable: 'Video is unavailable.',
  },
  fi: {
    viewer: 'Videoiden katselu',
    events: 'Tapahtumavideot',
    training: 'Treenivideot',
    eventsFinished: 'Tapahtumavideot päättyivät',
    trainingFinished: 'Treenivideot päättyivät',
    continueEvents: 'Jatka tapahtumavideoihin',
    continueTraining: 'Jatka treenivideoihin',
    eventsMessage: 'Olet saavuttanut tapahtumavideoiden lopun. Haluatko jatkaa treenivideoihin?',
    trainingMessage: 'Olet saavuttanut treenivideoiden lopun. Haluatko jatkaa tapahtumavideoihin?',
    noMoreVideos: 'Toisessa kategoriassa ei ole vielä videoita.',
    backToVideo: 'Takaisin nykyiseen videoon',
    backToGallery: 'Takaisin galleriaan',
    close: 'Sulje videoiden katselu',
    previous: 'Edellinen video',
    next: 'Seuraava video',
    video: 'Galleriavideo',
    loading: 'Ladataan videota...',
    unavailable: 'Video ei ole käytettävissä.',
  },
};

function LocalVideo({ item, caption, T, onEnded }) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    let objectUrl;

    setUrl(null);
    setFailed(false);

    try {
      if (!(item.blob instanceof Blob)) {
        throw new Error('Invalid video');
      }

      objectUrl = URL.createObjectURL(item.blob);
      setUrl(objectUrl);
    } catch {
      setFailed(true);
    }

    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [item.blob]);

  useEffect(() => {
    const video = videoRef.current;

    return () => {
      video?.pause();
    };
  }, [url]);

  if (failed) {
    return (
      <p role="status" className="p-8 text-center">
        {T.unavailable}
      </p>
    );
  }

  if (!url) {
    return (
      <p role="status" className="p-8 text-center">
        {T.loading}
      </p>
    );
  }

  return (
    <video
      ref={videoRef}
      src={url}
      controls
      autoPlay
      playsInline
      preload="metadata"
      onEnded={onEnded}
      aria-label={caption || T.video}
      onError={() => setFailed(true)}
      className="h-full w-full bg-black object-contain"
    />
  );
}

function VideoPlayer({ item, caption, T, onEnded }) {
  const embedUrl = getYouTubeEmbedUrl(item.youtube);

  if (embedUrl) {
    return (
      <GalleryYouTubePlayer
        youtube={item.youtube}
        caption={caption}
        T={T}
        onEnded={onEnded}
      />
    );
  }

  if (item.blob instanceof Blob) {
    return (
      <LocalVideo
        item={item}
        caption={caption}
        T={T}
        onEnded={onEnded}
      />
    );
  }

  return (
    <p role="status" className="p-8 text-center">
      {T.unavailable}
    </p>
  );
}

export default function GalleryVideoLightbox({
  videos,
  activeIndex,
  category,
  nextCategory,
  nextCategoryCount,
  onCategoryChange,
  onChange,
  onClose,
  lang,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const transitionRef = useRef(null);
  const [showTransition, setShowTransition] = useState(false);

  const T = TEXT[lang] || TEXT.en;
  const item = videos[activeIndex];
  const count = videos.length;

  const caption =
    item?.caption?.[lang] ||
    item?.caption?.[lang === 'en' ? 'fi' : 'en'] ||
    '';

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    dialog.showModal();
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (showTransition) {
      transitionRef.current?.focus();
    }
  }, [showTransition]);

  function navigate(direction) {
    if (showTransition || count === 0) return;

    const nextIndex = activeIndex + direction;

    if (nextIndex < 0) return;

    if (nextIndex >= count) {
      setShowTransition(true);
      return;
    }

    onChange(nextIndex);
  }

  function continueCategory() {
    if (!nextCategoryCount) return;

    setShowTransition(false);
    onCategoryChange();
    closeRef.current?.focus();
  }

  function returnToVideo() {
    setShowTransition(false);
    closeRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (showTransition) return;
    // Preserve native video seeking and volume controls.
    if (event.target.closest?.('video, iframe, input')) {
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      navigate(-1);
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      navigate(1);
    }
  }

  const navClass =
    'grid h-11 w-11 shrink-0 place-items-center rounded-full ' +
    'bg-white/15 text-3xl text-white transition hover:bg-white/30 ' +
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

  return (
    <dialog
      ref={dialogRef}
      aria-label={T.viewer}
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-screen max-w-none border-0 bg-black/95 p-0 text-white backdrop:bg-black"
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between px-4 py-3">
          <span
            aria-live="polite"
            className="text-sm font-medium text-white/80"
          >
            {T[category]} · {count > 0 ? activeIndex + 1 : 0} / {count}
          </span>

          <button
            ref={closeRef}
            type="button"
            aria-label={T.close}
            title={T.close}
            onClick={onClose}
            className={navClass}
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </header>

        <div
          className="flex min-h-0 flex-1 items-center justify-center px-3 sm:px-8"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onClose();
            }
          }}
        >
          {showTransition ? (
            <section
              ref={transitionRef}
              tabIndex={-1}
              aria-labelledby="video-transition-title"
              className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-white/20 bg-neutral-900 p-6 text-center shadow-xl sm:p-8"
            >
              <div
                aria-hidden="true"
                className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-white/10 text-3xl"
              >
                &#10003;
              </div>

              <h2
                id="video-transition-title"
                className="mb-3 text-xl font-semibold sm:text-2xl"
              >
                {category === 'events'
                  ? T.eventsFinished
                  : T.trainingFinished}
              </h2>

              <p className="mb-6 text-sm leading-relaxed text-white/75 sm:text-base">
                {nextCategoryCount > 0
                  ? category === 'events'
                    ? T.eventsMessage
                    : T.trainingMessage
                  : T.noMoreVideos}
              </p>

              <div className="grid gap-3">
                {nextCategoryCount > 0 && (
                  <button
                    type="button"
                    onClick={continueCategory}
                    className="min-h-11 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-black transition hover:bg-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {nextCategory === 'events'
                      ? T.continueEvents
                      : T.continueTraining}
                    <span aria-hidden="true"> &rarr;</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={returnToVideo}
                  className="min-h-11 rounded-xl border border-white/30 px-4 py-3 text-sm font-semibold transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  {T.backToVideo}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-11 rounded-xl px-4 py-3 text-sm text-white/75 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  {T.backToGallery}
                </button>
              </div>
            </section>
          ) : item && (
            <div
              className="relative aspect-video overflow-hidden rounded-lg bg-black"
              style={{
                width: 'min(100%, 1400px, calc((100dvh - 180px) * 1.777778))',
              }}
            >
              <VideoPlayer
                key={item.id || item.youtube || item.src}
                item={item}
                caption={caption}
                T={T}
                onEnded={() => navigate(1)}
              />
            </div>
          )}
        </div>

        {!showTransition && (
        <footer className="shrink-0 px-4 pb-4 pt-3">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
            {count > 0 && (
              <button
                type="button"
                disabled={activeIndex === 0}
                aria-label={T.previous}
                title={T.previous}
                onClick={() => navigate(-1)}
                className={`${navClass} disabled:cursor-not-allowed disabled:opacity-30`}
              >
                <span aria-hidden="true">&#8249;</span>
              </button>
            )}

            <p className="max-h-[12dvh] flex-1 overflow-y-auto text-center text-sm font-medium sm:text-base">
              {caption || T.video}
            </p>

            {count > 0 && (
              <button
                type="button"
                aria-label={T.next}
                title={T.next}
                onClick={() => navigate(1)}
                className={navClass}
              >
                <span aria-hidden="true">&#8250;</span>
              </button>
            )}
          </div>
        </footer>
        )}
      </div>
    </dialog>
  );
}
