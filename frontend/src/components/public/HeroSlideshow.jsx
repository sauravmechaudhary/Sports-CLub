// Picture box in the Home page hero: the 7 fencer drawings, one after another.
// A new drawing fades in every 3 seconds. Pauses while the mouse is over it.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DISCIPLINES } from '../../data/clubInfo.js';

const SLIDE_TIME = 3000; // milliseconds

export default function HeroSlideshow() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Next drawing after 3 seconds
  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = setTimeout(() => setCurrent((c) => (c + 1) % DISCIPLINES.length), SLIDE_TIME);
    return () => clearTimeout(timer);
  }, [current, paused, reduceMotion]);

  return (
    <div
      className="relative aspect-[5/4] overflow-hidden rounded-2xl bg-[#f8e8cd]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* All 7 drawings lie on top of each other; only the current one is visible.
          The drawings are in frontend/public/disciplines/ */}
      {DISCIPLINES.map((key, i) => (
        <img
          key={key}
          src={`/disciplines/${key}.png`}
          alt={t(`public.disciplines.${key}`)}
          className={`absolute inset-0 h-full w-full object-contain p-6 mix-blend-multiply transition-opacity duration-700 ${
            i === current ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
    </div>
  );
}