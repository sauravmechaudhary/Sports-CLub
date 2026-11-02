// The 4 number boxes at the top of Home (admin) and Admin.
import { useTranslation } from 'react-i18next';

export default function StatCards({ stats }) {
  const { t } = useTranslation();
  const items = [
    { label: t('admin.stats.active'), value: stats.activeMembers },
    { label: t('admin.stats.out'), value: stats.outMembers },
    { label: t('admin.stats.instructors'), value: stats.instructors },
    { label: t('admin.stats.pending'), value: stats.pendingLevelUps, alert: stats.pendingLevelUps > 0 },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="rounded-xl border border-line bg-white px-4 py-3">
          <span className="label">{i.label}</span>
          <b className={`block font-display text-4xl leading-none tabular-nums ${i.alert ? 'text-signal-600' : ''}`}>{i.value}</b>
        </div>
      ))}
    </div>
  );
}
