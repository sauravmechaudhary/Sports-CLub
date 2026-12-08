import { useEffect, useRef, useState } from 'react';

const TEXT = {
  en: {
    viewer: 'Photo viewer',
    close: 'Close photo viewer',
    previous: 'Previous photo',
    next: 'Next photo',
    photo: 'Gallery photo',
    unavailable: 'Photo is unavailable.',
  },
  fi: {
    viewer: 'Kuvien katselu',
    close: 'Sulje kuvien katselu',
    previous: 'Edellinen kuva',
    next: 'Seuraava kuva',
    photo: 'Galleriakuva',
    unavailable: 'Kuva ei ole käytettävissä.',
  },
};

function FullPhoto({ item, caption, T }) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl;

    setFailed(false);
    setUrl(null);

    try {
      if (item.blob instanceof Blob) {
        objectUrl = URL.createObjectURL(item.blob);
        setUrl(objectUrl);
      } else {
        setUrl(item.src || null);
      }
    } catch {
      setFailed(true);
    }

    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [item.blob, item.src]);

  if (failed) {
    return (
      <p role="status" className="p-8 text-center text-white">
        {T.unavailable}
      </p>
    );
  }

  if (!url) return null;

  return (
    <img
      src={url}
      alt={caption || T.photo}
      draggable={false}
      onError={() => setFailed(true)}
      className="max-h-full max-w-full select-none object-contain"
    />
  );
}

export default function GalleryLightbox({
  photos,
  activeIndex,
  onChange,
  onClose,
  lang,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const touchStart = useRef(null);

  const T = TEXT[lang] || TEXT.en;
  const item = photos[activeIndex];
  const count = photos.length;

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

  function navigate(direction) {
    if (count < 2) return;

    onChange(
      (activeIndex + direction + count) % count
    );
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      navigate(-1);
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      navigate(1);
    }
  }

  function handleTouchStart(event) {
    if (event.touches.length !== 1) {
      touchStart.current = null;
      return;
    }

    touchStart.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
    };
  }

  function handleTouchEnd(event) {
    const start = touchStart.current;
    touchStart.current = null;

    if (!start || !event.changedTouches.length) return;

    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;

    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      navigate(dx < 0 ? 1 : -1);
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
      <div
        className="flex h-full flex-col"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <div className="flex shrink-0 items-center justify-between px-4 py-3">
          <span
            aria-live="polite"
            className="text-sm font-medium text-white/80"
          >
            {count > 0 ? activeIndex + 1 : 0} / {count}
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
        </div>

        <div
          className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onClose();
            }
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={() => {
            touchStart.current = null;
          }}
        >
          {count > 1 && (
            <button
              type="button"
              aria-label={T.previous}
              title={T.previous}
              onClick={() => navigate(-1)}
              className={`${navClass} absolute left-2 z-10 sm:left-4`}
            >
              <span aria-hidden="true">&#8249;</span>
            </button>
          )}

          {item && (
            <FullPhoto
              key={item.id || item.src}
              item={item}
              caption={caption}
              T={T}
            />
          )}

          {count > 1 && (
            <button
              type="button"
              aria-label={T.next}
              title={T.next}
              onClick={() => navigate(1)}
              className={`${navClass} absolute right-2 z-10 sm:right-4`}
            >
              <span aria-hidden="true">&#8250;</span>
            </button>
          )}
        </div>

        <div className="max-h-[20dvh] shrink-0 overflow-y-auto px-6 py-4 text-center">
          {caption && (
            <p className="text-sm font-medium sm:text-base">
              {caption}
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
