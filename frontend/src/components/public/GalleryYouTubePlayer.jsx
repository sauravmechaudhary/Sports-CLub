import { useEffect, useRef, useState } from 'react';
import { getYouTubeEmbedUrl } from '../../lib/youtubeVideo.js';
import { loadYouTubePlayerApi } from '../../lib/youtubePlayerApi.js';

export default function GalleryYouTubePlayer({
  youtube,
  caption,
  T,
  onEnded,
}) {
  const containerRef = useRef(null);
  const endedRef = useRef(onEnded);
  const [failed, setFailed] = useState(false);

  const label = caption || T.video;

  useEffect(() => {
    endedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    const container = containerRef.current;
    const embedUrl = getYouTubeEmbedUrl(youtube);

    if (!container || !embedUrl) {
      setFailed(true);
      return;
    }

    let active = true;
    let player = null;
    let completed = false;

    setFailed(false);

    const url = new URL(embedUrl);

    url.searchParams.set('enablejsapi', '1');
    url.searchParams.set('origin', window.location.origin);
    url.searchParams.set('autoplay', '1');
    url.searchParams.set('playsinline', '1');
    url.searchParams.set('rel', '0');

    const iframe = document.createElement('iframe');

    iframe.src = url.toString();
    iframe.title = label;
    iframe.className = 'h-full w-full border-0';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';

    iframe.allow =
      'accelerometer; autoplay; clipboard-write; ' +
      'encrypted-media; gyroscope; picture-in-picture; fullscreen';

    iframe.allowFullscreen = true;

    container.replaceChildren(iframe);

    async function connectPlayer() {
      try {
        const YT = await loadYouTubePlayerApi();

        if (!active) return;

        player = new YT.Player(iframe, {
          events: {
            onStateChange(event) {
              if (!active || completed) return;

              if (event.data === YT.PlayerState.ENDED) {
                completed = true;
                endedRef.current?.();
              }
            },

            onError() {
              if (!active) return;

              setFailed(true);
            },
          },
        });
      } catch {
        // Keep ordinary iframe playback available
        // if the API cannot be loaded.
      }
    }

    connectPlayer();

    return () => {
      active = false;

      try {
        player?.destroy();
      } catch {
        // The iframe may already have been removed.
      }

      container.replaceChildren();
    };
  }, [youtube, label]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className="h-full w-full"
      />

      {failed && (
        <p
          role="status"
          className="pointer-events-none absolute inset-x-0 top-0 bg-black/80 p-3 text-center text-sm text-white"
        >
          {T.unavailable}
        </p>
      )}
    </div>
  );
}
