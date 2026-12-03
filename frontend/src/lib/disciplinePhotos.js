// Photos the admin added to a discipline (Dashboard > Admin > Disciplines). Everyone can see them.
//   GET /api/disciplines/:key/photos  ->  [{ id, url, alt, createdAt }]   (see API.md)
// Only the admin can add or remove photos; that happens in the Dashboard, not on this website.
// If an art has no photos, or the backend can't be reached, this returns [] and the pop-up
// shows the pictures in public/gallery/ instead, so nothing breaks.
import { useEffect, useState } from 'react';
import { api } from './api.js';

// Only show addresses that are real pictures: from the backend (https://, http://),
// from this website (/...), or a picture stored as data (the fake backend uses that).
const SAFE_URL = /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpe?g|webp|gif);base64,)/i;

const cache = new Map(); // key -> Promise<photo[]>, so each art is asked only once per visit

export function loadDisciplinePhotos(key) {
  if (!cache.has(key)) {
    cache.set(key, api(`/disciplines/${encodeURIComponent(key)}/photos`)
      .then((list) => (Array.isArray(list) ? list.filter((p) => typeof p?.url === 'string' && SAFE_URL.test(p.url)) : []))
      .catch(() => []));
  }
  return cache.get(key);
}

// In a component:  const photos = useDisciplinePhotos('rapier');   // null while loading, then an array
export function useDisciplinePhotos(key) {
  const [photos, setPhotos] = useState(null);
  useEffect(() => {
    let alive = true;
    setPhotos(null);
    loadDisciplinePhotos(key).then((list) => { if (alive) setPhotos(list); });
    return () => { alive = false; };
  }, [key]);
  return photos;
}
