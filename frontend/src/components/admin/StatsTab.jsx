// Admin > Statistics: sign-ups per level (Recharts), attendance rate, CSV export.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { api } from '../../lib/api.js';

export default function StatsTab({ feedback }) {
  const { t } = useTranslation();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api('/admin/stats').then(setStats).catch(feedback.fail);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function exportCsv() {
    try {
      const csv = await api('/admin/export/signups.csv');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'signups.csv';
      a.click();
      URL.revokeObjectURL(url);
      feedback.ok(t('admin.exported'));
    } catch (err) { feedback.fail(err); }
  }

  if (!stats) return null;

  const data = stats.byLevel.map((l) => ({ name: t(`levels.${l.level}`), signups: l.signups }));
  const { pastSignups, attended } = stats.attendance;
  const rate = pastSignups ? Math.round((attended / pastSignups) * 100) : 0;

  return (
    <div className="grid items-start gap-5 md:grid-cols-[2fr_1fr]">
      <section className="card">
        <h2 className="h2">{t('admin.signupsByLevel')}</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#dcdfe6" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="signups" name={t('admin.signups')} fill="#c8a45c" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="card">
        <span className="label">{t('admin.attendanceRate')}</span>
        <b className="font-display text-6xl leading-none tabular-nums">{rate}%</b>
        <p className="text-sm text-gray-500 tabular-nums">{t('admin.attendanceDetail', { attended, total: pastSignups })}</p>
        <button type="button" className="btn" onClick={exportCsv}>{t('admin.exportCsv')}</button>
      </section>
    </div>
  );
}
