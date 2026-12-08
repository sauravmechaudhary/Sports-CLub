import { useEffect, useState } from 'react';
import { listGalleryMedia } from '../lib/galleryStorage.js';
import { isYouTubeVideoId } from '../lib/youtubeVideo.js';

export function isPublishedGalleryItem(item) {
  if (!item || item.published !== true) return false;

  if (item.source === 'youtube') {
    return item.type === 'video' &&
      isYouTubeVideoId(item.youtube);
  }

  return item.blob instanceof Blob &&
    (item.type === 'photo' || item.type === 'video');
}

export function usePublishedGallery() {
  const [state, setState] = useState({
    items: [],
    loading: true,
    error: false,
  });

  useEffect(() => {
    let active = true;
    let busy = false;
    let queued = false;

    async function refresh() {
      if (!active) return;

      if (busy) {
        queued = true;
        return;
      }

      busy = true;

      try {
        const records = await listGalleryMedia({
          publishedOnly: true,
        });

        if (!active) return;

        const items = records.filter(isPublishedGalleryItem);

        setState((previous) => {
          const previousById = new Map(
            previous.items.map((item) => [item.id, item])
          );

          const stableItems = items.map((item) => {
            const old = previousById.get(item.id);

            return old && old.updatedAt === item.updatedAt
              ? old
              : item;
          });

          return {
            items: stableItems,
            loading: false,
            error: false,
          };
        });
      } catch {
        if (active) {
          setState({
            items: [],
            loading: false,
            error: true,
          });
        }
      } finally {
        busy = false;

        if (active && queued) {
          queued = false;
          void refresh();
        }
      }
    }

    function refreshVisible() {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    }

    void refresh();

    window.addEventListener('focus', refreshVisible);
    document.addEventListener(
      'visibilitychange',
      refreshVisible
    );

    const timer = window.setInterval(
      refreshVisible,
      15000
    );

    return () => {
      active = false;
      window.clearInterval(timer);

      window.removeEventListener(
        'focus',
        refreshVisible
      );

      document.removeEventListener(
        'visibilitychange',
        refreshVisible
      );
    };
  }, []);

  return state;
}
