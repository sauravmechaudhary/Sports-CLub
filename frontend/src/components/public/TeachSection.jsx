// "What we teach" section on the Home page: heading, 7 picture cards and the pop-up.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DISCIPLINES } from '../../data/clubInfo.js';
import { CARD_TEXT, TEACH_LABELS } from '../../data/teachCards.js';
import DisciplinePopup from './DisciplinePopup.jsx';

// Cut corners for the cards (like an old plaque)
const CUT = 'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)';

// Thin gold line with a ⚜ (or text) in the middle
function GoldRule({ children }) {
  return (
    <div className="flex items-center justify-center gap-3 text-[#b08a3e]">
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-[#b08a3e] sm:w-36" />
      {children}
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-[#b08a3e] sm:w-36" />
    </div>
  );
}

function TeachCard({ index, name, text, more, onOpen }) {
  const key = DISCIPLINES[index];
  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ clipPath: CUT }}
      className="group bg-[#c9ad74] p-[1.5px] text-left transition duration-200 hover:-translate-y-1 hover:drop-shadow-[0_8px_14px_rgba(90,60,20,0.25)] focus:outline-none focus-visible:-translate-y-1"
    >
      <div style={{ clipPath: CUT }} className="flex h-full min-h-[210px] gap-2 bg-gradient-to-br from-[#fbf3e3] to-[#f6ead2] py-2.5 pl-2 pr-4 lg:h-[250px]">
        {/* Whole drawing, never cut */}
        <img src={`/disciplines/${key}.png`} alt="" className="max-w-[42%] self-end object-contain mix-blend-multiply" style={{ maxHeight: '100%' }} />
        <div className="flex min-w-0 flex-1 flex-col pt-2 font-serif">
          <span className="text-[22px] font-bold leading-none text-[#c8962e]">{String(index + 1).padStart(2, '0')}.</span>
          <h3 className="mb-2 mt-1 text-[21px] font-bold leading-tight text-[#14193a]">{name}</h3>
          <span className="mb-2.5 h-[1.5px] w-11 bg-[#b08a3e]" />
          <p className="flex-1 text-sm leading-snug text-[#3a3630]">{text}</p>
          <span className="mt-2 flex items-center gap-2.5 font-semibold text-[#6e4f1c]">
            {more}
            <span className="grid h-6 w-6 place-items-center rounded-full bg-[#8a6a2c] text-xs text-[#fbf3e3] group-hover:bg-[#5e4515]">➜</span>
          </span>
        </div>
      </div>
    </button>
  );
}

export default function TeachSection() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('fi') ? 'fi' : 'en';
  const L = TEACH_LABELS[lang];
  const [open, setOpen] = useState(null); // index of the open card, or null

  const card = (key, i) => (
    <TeachCard
      key={key}
      index={i}
      name={t(`public.disciplines.${key}`)}
      text={CARD_TEXT[lang][key]}
      more={L.learnMore}
      onOpen={() => setOpen(i)}
    />
  );

  return (
    <section className="relative overflow-hidden bg-white py-14 md:py-16">
      {/* Corner sketches (hidden on small screens) */}
      <img src="/teach/knights.png" alt="" className="pointer-events-none absolute left-0 top-0 hidden w-[350px] opacity-55 md:block" />
      <img src="/teach/castle.png" alt="" className="pointer-events-none absolute right-0 top-0 hidden w-[340px] opacity-45 md:block" />
      <img src="/teach/corner-left.png" alt="" className="pointer-events-none absolute bottom-0 left-0 hidden w-[120px] md:block" />
      <img src="/teach/corner-right.png" alt="" className="pointer-events-none absolute bottom-0 right-0 hidden w-[120px] md:block" />

      {/* Heading */}
      <div className="relative px-4 text-center font-serif">
        <div className="text-3xl leading-none text-[#b08a3e]">⚜</div>
        <GoldRule><span className="text-base tracking-[0.18em] text-[#7a5a22] sm:text-xl">{t('public.teachKicker').toUpperCase()}</span></GoldRule>
        <h2 className="mb-2 mt-1 text-4xl font-semibold text-[#14193a] sm:text-6xl">{t('public.teachTitle')}</h2>
        <p className="text-base text-[#3d3a35] sm:text-lg">{t('public.teachText')}</p>
        <div className="mb-7 mt-3"><GoldRule><span className="text-2xl">⚜</span></GoldRule></div>
      </div>

      {/* Cards: 4 on top, 3 below (desktop). 2 per row on tablets, 1 on phones. */}
      <div className="relative mx-auto max-w-[1300px] px-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DISCIPLINES.slice(0, 4).map((key, i) => card(key, i))}
        </div>
        <div className="mx-auto mt-4 grid gap-4 sm:grid-cols-2 lg:w-[90%] lg:grid-cols-3">
          {DISCIPLINES.slice(4).map((key, i) => card(key, i + 4))}
        </div>
      </div>

      {/* Footer line */}
      <div className="relative mt-8 px-4 text-center font-serif">
        <GoldRule><span className="text-xl">⚜</span></GoldRule>
        <p className="mt-2 text-xs uppercase tracking-[0.32em] text-[#7a5a22] sm:text-sm">{L.footer}</p>
      </div>

      {open !== null && (
        <DisciplinePopup index={open} onChange={setOpen} onClose={() => setOpen(null)} />
      )}
    </section>
  );
}
