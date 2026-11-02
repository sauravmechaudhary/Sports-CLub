// Admin > Level-ups: approve requests that an instructor already verified.
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api.js';
import LevelBadge from '../LevelBadge.jsx';
import StatusPill from '../StatusPill.jsx';

export default function LevelUpsTab({ feedback }) {
  const { t } = useTranslation();
  const [requests, setRequests] = useState([]);

  const load = useCallback(async () => {
    try { setRequests(await api('/level-requests')); } catch (err) { feedback.fail(err); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(r, action) {
    try {
      await api(`/level-requests/${r.id}/${action}`, { method: 'PATCH' });
      feedback.ok(action === 'approve'
        ? t('admin.approved', { name: r.member.name, level: t(`levels.${r.toLevel}`) })
        : t('admin.rejected'));
      load();
    } catch (err) { feedback.fail(err); }
  }

  const waiting = requests.filter((r) => r.status === 'verified');
  const others = requests.filter((r) => r.status !== 'verified');

  return (
    <>
      <section className="card">
        <h2 className="h2">{t('admin.tabs.levelups')}</h2>
        {waiting.length === 0 && <p className="text-gray-500">{t('admin.noneLevelups')}</p>}
        {waiting.map((r) => (
          <div key={r.id} className="flex flex-col gap-2.5 rounded-lg border border-line bg-field p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><b>{r.member.name}</b><StatusPill status={r.status} /></div>
            <div className="flex flex-wrap items-center gap-2"><LevelBadge level={r.fromLevel} /><span className="text-gray-500">→</span><LevelBadge level={r.toLevel} /></div>
            <p className="text-sm text-gray-500">{t('account.verifiedBy', { name: r.instructor.name })} · {t('account.attendedCount', { count: r.attendedCount })}</p>
            {r.note && <p className="text-sm">“{r.note}”</p>}
            <div className="flex gap-2">
              <button type="button" className="btn btn-sm" onClick={() => act(r, 'approve')}>{t('admin.approve')}</button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => act(r, 'reject')}>{t('admin.reject')}</button>
            </div>
          </div>
        ))}
      </section>

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-field text-left text-xs uppercase tracking-wider text-gray-500">
            <tr><th className="px-3 py-2.5" colSpan={4}>{t('admin.allRequests')}</th></tr>
          </thead>
          <tbody>
            {others.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="px-3 py-2.5 font-semibold">{r.member.name}</td>
                <td className="whitespace-nowrap px-3 py-2.5">{t(`levels.${r.fromLevel}`)} → {t(`levels.${r.toLevel}`)}</td>
                <td className="px-3 py-2.5">{r.instructor.name}</td>
                <td className="px-3 py-2.5"><StatusPill status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
