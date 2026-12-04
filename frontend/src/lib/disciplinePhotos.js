// Discipline galleries currently use bundled website pictures.
// Administrator-managed photographs are a future backend feature.
// Preserve the helper interface for future public API integration.

const EMPTY_PHOTOS = Object.freeze([]);

export function loadDisciplinePhotos(key) {
  return Promise.resolve(EMPTY_PHOTOS);
}

export function useDisciplinePhotos(key) {
  return EMPTY_PHOTOS;
}
