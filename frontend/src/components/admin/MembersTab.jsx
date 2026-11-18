// Admin > Members: who is active / out, change level, remove.
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api.js';
import { LEVELS } from '../../lib/levels.js';
import { formatDate, iso } from '../../lib/dates.js';
import StatusPill from '../StatusPill.jsx';

export default function MembersTab({ feedback }) {
  const { t, i18n } = useTranslation();
  const [members, setMembers] = useState([]);
  const [filter, setFilter] = useState('all'); // all | active | out
  const [search, setSearch] = useState('');
  const [confirmId, setConfirmId] = useState(null);

  const load = useCallback(async () => {
    try { setMembers(await api('/admin/users?role=member')); } catch (err) { feedback.fail(err); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  async function update(m, data, msg) {
    try {
      await api(`/admin/users/${m.id}`, { method: 'PATCH', body: data });
      feedback.ok(msg);
      load();
    } catch (err) { feedback.fail(err); }
  }

  async function remove(m) {
    try {
      await api(`/admin/users/${m.id}`, { method: 'DELETE' });
      setConfirmId(null);
      feedback.ok(t('admin.removed', { name: m.name }));
      load();
    } catch (err) { feedback.fail(err); }
  }

  const q = search.toLowerCase();
  const shown = members
    .filter((m) => filter === 'all' || m.status === filter)
    .filter((m) => `${m.name} ${m.email}`.toLowerCase().includes(q));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {['all', 'active', 'out'].map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`${filter === f ? 'btn' : 'btn-ghost'} btn-sm`}>
              {f === 'all' ? t('admin.all') : t(`status.${f}`)}
            </button>
          ))}
        </div>
        <input className="input max-w-xs" placeholder={t('admin.search')} aria-label={t('admin.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-field text-left text-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-3 py-2.5">{t('common.name')}</th><th className="px-3 py-2.5">{t('common.email')}</th>
              <th className="px-3 py-2.5">{t('common.level')}</th><th className="px-3 py-2.5">{t('common.status')}</th>
              <th className="px-3 py-2.5">{t('admin.joined')}</th><th className="px-3 py-2.5">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.id} className={`border-t border-line ${m.status === 'out' ? 'text-gray-500' : ''}`}>
                <td className="px-3 py-2.5 font-semibold">{m.name}</td>
                <td className="px-3 py-2.5">{m.email}</td>
                <td className="px-3 py-2.5">
                  <select className="input w-auto py-1" value={m.level} aria-label={t('common.level')}
                    onChange={(e) => update(m, { level: Number(e.target.value) }, t('admin.levelChanged'))}>
                    {LEVELS.map((n) => <option key={n} value={n}>{n}. {t(`levels.${n}`)}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2.5"><StatusPill status={m.status} /></td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{formatDate(iso(new Date(m.createdAt)), i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td className="px-3 py-2.5">
                  <div className="flex gap-1.5">
                    <button type="button" className="btn-ghost btn-sm"
                      onClick={() => update(m, { status: m.status === 'active' ? 'out' : 'active' },
                        t(m.status === 'active' ? 'admin.markedOut' : 'admin.markedActive', { name: m.name }))}>
                      {m.status === 'active' ? t('admin.markOut') : t('admin.markActive')}
                    </button>
                    {confirmId === m.id
                      ? <button type="button" className="btn-danger btn-sm" onClick={() => remove(m)}>{t('common.confirmRemove')}</button>
                      : <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirmId(m.id)}>{t('common.remove')}</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
