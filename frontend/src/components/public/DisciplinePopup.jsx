// Pop-up in the middle of the screen with details about one discipline.
// Top: 3-picture slider that changes by itself every 5 seconds.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DISCIPLINES } from '../../data/clubInfo.js';
import { DISCIPLINE_INFO, POPUP_LABELS } from '../../data/disciplines.js';
import { TEACH_LABELS, sliderPictures, SLIDE_TIME } from '../../data/teachCards.js';
import { useDisciplinePhotos } from '../../lib/disciplinePhotos.js';

// One picture in the slider. If a gallery photo is missing, show a placeholder.
function Slide({ pic, text }) {
  const [broken, setBroken] = useState(false);
  if (pic.drawing) {
    return (
      <div className="grid h-full w-full shrink-0 place-items-center bg-gradient-to-br from-[#fbf3e3] to-[#f1e2c4]">
        <img src={pic.src} alt="" className="h-[92%] object-contain mix-blend-multiply" />
      </div>
    );
  }
  if (broken) {
    return (
      <div className="flex h-full w-full shrink-0 flex-col items-center justify-center gap-1 bg-brand text-white">
        <span className="text-3xl">📷</span>
        <b>{text}</b>
      </div>
    );
  }
  return <img src={pic.src} alt={pic.alt || ''} onError={() => setBroken(true)} className="h-full w-full shrink-0 object-cover" />;
}

export default function DisciplinePopup({ index, onChange, onClose }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('fi') ? 'fi' : 'en';
  const key = DISCIPLINES[index];
  const info = DISCIPLINE_INFO[lang][key];
  const L = POPUP_LABELS[lang];
  const TL = TEACH_LABELS[lang];
  // Photos the admin added in the Dashboard; until they arrive (or if there are none) the default pictures show
  const adminPhotos = useDisciplinePhotos(key);
  const pics = sliderPictures(key, adminPhotos || []);
  const total = DISCIPLINES.length;

  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touchX, setTouchX] = useState(null);

  // Visitors who turned on "reduce motion" don't get automatic sliding
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const go = (i) => onChange((i + total) % total); // previous / next discipline
  const show = (i) => setSlide((i + pics.length) % pics.length); // previous / next picture

  // New discipline, or the admin photos arrived -> start again from the first picture
  useEffect(() => { setSlide(0); }, [index, pics.length]);

  // Automatic sliding: after SLIDE_TIME go to the next picture.
  // Depends on `slide`, so clicking an arrow or dot starts the 5 seconds again.
  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = setTimeout(() => setSlide((s) => (s + 1) % pics.length), SLIDE_TIME);
    return () => clearTimeout(timer); // stops the timer when the pop-up closes
  }, [slide, index, paused, reduceMotion, pics.length]);

  // Keyboard: Esc closes, arrows change discipline. Page behind does not scroll.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [index]);

  // Swipe on phones
  const onTouchEnd = (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (dx > 40) show(slide - 1);
    if (dx < -40) show(slide + 1);
    setTouchX(null);
  };

  const roundBtn = 'grid place-items-center rounded-full bg-white/90 text-ink shadow-md hover:bg-white';

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-navy/60 p-3 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(`public.disciplines.${key}`)}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-[576px] flex-col overflow-hidden rounded-[22px] bg-white shadow-2xl"
      >
        {/* ---------- Picture slider ---------- */}
        <div
          className="relative h-[210px] shrink-0 overflow-hidden sm:h-[250px]"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
          onTouchEnd={onTouchEnd}
        >
          <div className="flex h-full transition-transform duration-500" style={{ transform: `translateX(-${slide * 100}%)` }}>
            {pics.map((pic) => <Slide key={pic.src} pic={pic} text={TL.galleryPlaceholder} />)}
          </div>

          <button type="button" onClick={onClose} aria-label={L.close} className={`${roundBtn} absolute right-3.5 top-3.5 h-10 w-10 text-lg`}>✕</button>
          <button type="button" onClick={() => show(slide - 1)} aria-label={TL.prevPic} className={`${roundBtn} absolute left-3.5 top-1/2 h-9 w-9 -translate-y-1/2 font-bold`}>‹</button>
          <button type="button" onClick={() => show(slide + 1)} aria-label={TL.nextPic} className={`${roundBtn} absolute right-3.5 top-1/2 h-9 w-9 -translate-y-1/2 font-bold`}>›</button>

          <span className="absolute bottom-2.5 left-3.5 rounded-full bg-navy/55 px-2.5 py-0.5 text-xs font-semibold text-white">{slide + 1} / {pics.length}</span>

          {/* Dots: the current one is long and fills up with gold during the 5 seconds */}
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
            {pics.map((pic, i) => (
              <button
                key={pic.src}
                type="button"
                onClick={() => show(i)}
                aria-label={`${TL.goToPic} ${i + 1}`}
                className={`h-2 overflow-hidden rounded-full bg-white/70 ring-1 ring-black/10 transition-all ${i === slide ? 'w-6' : 'w-2'}`}
              >
                {i === slide && (
                  <span
                    key={`${index}-${slide}`}
                    className="block h-full bg-pitch-500"
                    style={reduceMotion ? { width: '100%' } : { animation: `slideFill ${SLIDE_TIME}ms linear forwards`, animationPlayState: paused ? 'paused' : 'running' }}
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ---------- Header ---------- */}
        <div className="flex shrink-0 items-center gap-4 border-b border-line px-6 py-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand text-lg font-bold text-white">{index + 1}</span>
          <div>
            <span className="kicker">{t('public.teachKicker')}</span>
            <h3 className="font-serif text-3xl font-semibold leading-tight text-ink">{t(`public.disciplines.${key}`)}</h3>
          </div>
        </div>

        {/* ---------- Details (scrolls if the screen is small) ---------- */}
        <div className="overflow-y-auto px-6 py-5 text-gray-600">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#f6efe2] p-3.5">
              <span className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-pitch-600">{L.era}</span>
              <b className="mt-1 block text-ink">{info.era}</b>
            </div>
            <div className="rounded-2xl bg-[#e8edf6] p-3.5">
              <span className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-brand">{L.weapon}</span>
              <b className="mt-1 block text-ink">{info.weapon}</b>
            </div>
          </div>

          <p className="my-4 text-[17px] leading-relaxed">{info.text}</p>

          <h4 className="mb-2 font-semibold text-ink">{L.train}</h4>
          <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {info.train.map((item) => (
              <li key={item} className="flex gap-2"><span className="text-pitch-500">•</span>{item}</li>
            ))}
          </ul>

          <p className="mt-4 text-sm"><b className="text-ink">{L.sources}:</b> {info.sources}</p>
        </div>

        {/* ---------- Previous / Next discipline ---------- */}
        <div className="flex shrink-0 items-center justify-between border-t border-line px-4 py-3.5 text-[15px] font-bold text-gray-600">
          <button type="button" onClick={() => go(index - 1)} className="rounded-full border border-line px-4 py-1.5 hover:bg-field">← {L.prev}</button>
          <span className="font-medium">{index + 1} / {total}</span>
          <button type="button" onClick={() => go(index + 1)} className="rounded-full border border-line px-4 py-1.5 hover:bg-field">{L.next} →</button>
        </div>
      </div>
    </div>
  );
}
