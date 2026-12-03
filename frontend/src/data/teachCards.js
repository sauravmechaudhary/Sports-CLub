// Texts and pictures for the "What we teach" cards and the pop-up slider.
// Card names come from en.json / fi.json (public.disciplines.*).

// Short text shown on each card
export const CARD_TEXT = {
  en: {
    longsword: 'Two-handed medieval sword combat, studying historical manuscripts, guards and cuts.',
    sidesword: 'Renaissance Italian fencing with a single-handed sword.',
    rapier: 'Renaissance civilian swordsmanship focused on precision and timing.',
    saber: 'Military saber traditions, emphasizing cutting, thrusting and mobility.',
    messer: 'German medieval single-edged sword techniques.',
    gekiken: 'Japanese sword tradition using protective equipment and bamboo swords.',
    wrestling: 'Medieval grappling techniques including throws, locks and close combat.',
  },
  fi: {
    longsword: 'Kaksikätinen keskiajan miekkailu: historialliset käsikirjoitukset, asennot ja lyönnit.',
    sidesword: 'Renessanssin italialainen miekkailu yhden käden miekalla.',
    rapier: 'Renessanssin siviilimiekkailu, jossa korostuvat tarkkuus ja ajoitus.',
    saber: 'Sotilassapelin perinteet: lyönnit, pistot ja liikkuvuus.',
    messer: 'Keskiajan saksalaiset tekniikat yksiteräisellä miekalla.',
    gekiken: 'Japanilainen miekkaperinne suojavarusteilla ja bambumiekoilla.',
    wrestling: 'Keskiajan painitekniikat: heitot, lukot ja lähitaistelu.',
  },
};

// Small labels used in the section and the pop-up
export const TEACH_LABELS = {
  en: {
    learnMore: 'Learn more',
    footer: 'Discover the historical martial arts',
    galleryPlaceholder: 'Photo from the club gallery',
    prevPic: 'Previous picture',
    nextPic: 'Next picture',
    goToPic: 'Show picture',
  },
  fi: {
    learnMore: 'Lue lisää',
    footer: 'Tutustu historiallisiin kamppailulajeihin',
    galleryPlaceholder: 'Kuva seuran galleriasta',
    prevPic: 'Edellinen kuva',
    nextPic: 'Seuraava kuva',
    goToPic: 'Näytä kuva',
  },
};

// Pictures in the pop-up slider: 1st = the drawing from the card, then the photos.
//  - Photos the admin added in the Dashboard (adminPhotos, from lib/disciplinePhotos.js) come first.
//    When an art has admin photos, they replace the default pictures below.
//  - Otherwise the default pictures in frontend/public/gallery/ with these names.
// A photo that is missing shows a placeholder instead, so nothing breaks.
export function sliderPictures(key, adminPhotos = []) {
  const drawing = { src: `/disciplines/${key}.png`, drawing: true };
  if (adminPhotos.length) {
    return [drawing, ...adminPhotos.map((p) => ({ src: p.url, alt: p.alt || '' }))];
  }
  return [
    drawing,
    { src: `/gallery/${key}-1.jpg` },
    { src: `/gallery/${key}-2.jpg` },
  ];
}

// How long each picture stays before the slider moves on (milliseconds)
export const SLIDE_TIME = 5000;
