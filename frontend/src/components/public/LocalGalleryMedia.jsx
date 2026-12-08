import { useEffect, useState } from 'react';

export default function LocalGalleryMedia({
  item,
  caption,
  T,
}) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl;

    setFailed(false);
    setUrl(null);

    try {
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

  if (failed) {
    return (
      <div className="grid aspect-[4/3] place-items-center bg-gray-100 p-4 text-center text-sm text-gray-500">
        {T.mediaUnavailable}
      </div>
    );
  }

  if (!url) {
    return (
      <div className="aspect-[4/3] bg-gray-100" />
    );
  }

  return item.type === 'video' ? (
    <video
      src={url}
      controls
      playsInline
      preload="metadata"
      aria-label={caption || T.video}
      onError={() => setFailed(true)}
      className="aspect-video w-full bg-black object-contain"
    />
  ) : (
    <img
      src={url}
      alt={caption || T.photo}
      loading="lazy"
      onError={() => setFailed(true)}
      className="aspect-[4/3] w-full bg-gray-100 object-contain"
    />
  );
}
