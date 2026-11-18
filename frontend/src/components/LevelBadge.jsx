// Shows a level as little bars (one per level) + its name, e.g. ▮▮▯ Intermediate
import { useTranslation } from 'react-i18next';
import { LEVELS } from '../lib/levels.js';

export default function LevelBadge({ level }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold">
      <span className="flex gap-0.5" aria-hidden="true">
        {LEVELS.map((i) => (
          <i key={i} className={`h-3 w-1.5 rounded-sm ${i <= level ? 'bg-pitch-600' : 'bg-line'}`} />
        ))}
      </span>
      {t(`levels.${level}`)}
    </span>
  );
}

// Big step meter (one step per level) used on Home and Account.
export function LevelMeter({ level }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {LEVELS.map((i) => (
        <div key={i} className={`border-t-[6px] pt-1.5 text-xs font-semibold ${i <= level ? 'border-pitch-600 text-ink' : 'border-line text-gray-500'}`}>
          <span className={i === level ? 'text-pitch-600' : ''}>{i}. {t(`levels.${i}`)}</span>
        </div>
      ))}
    </div>
  );
}
