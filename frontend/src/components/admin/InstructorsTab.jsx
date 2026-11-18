// Admin > Instructors: list, change the highest level they teach, add, remove.
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api.js';
import { LEVELS } from '../../lib/levels.js';

export default function InstructorsTab({ feedback }) {
  const { t } = useTranslation();
  const [list, setList] = useState([]);
  const [confirmId, setConfirmId] = useState(null);
  const empty = { name: '', email: '', maxLevel: 2 };
  const [form, setForm] = useState(empty);

  const load = useCallback(async () => {
    try { setList(await api('/admin/users?role=instructor')); } catch (err) { feedback.fail(err); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  async function setMaxLevel(i, maxLevel) {
    try {
      await api(`/admin/users/${i.id}`, { method: 'PATCH', body: { maxLevel } });
      feedback.ok(t('admin.levelChanged'));
      load();
    } catch (err) { feedback.fail(err); }
  }

  async function remove(i) {
    try {
      await api(`/admin/users/${i.id}`, { method: 'DELETE' });
      setConfirmId(null);
      feedback.ok(t('admin.removed', { name: i.name }));
      load();
    } catch (err) { feedback.fail(err); }
  }

  async function add(e) {
    e.preventDefault();
    try {
      await api('/admin/instructors', { method: 'POST', body: form });
      feedback.ok(t('admin.added', { name: form.name }));
      setForm(empty);
      load();
    } catch (err) { feedback.fail(err); }
  }

  return (
    <>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-field text-left text-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-3 py-2.5">{t('common.name')}</th><th className="px-3 py-2.5">{t('common.email')}</th>
<th className="px-3 py-2.5">{t('account.teaches')}</th>
              <th className="px-3 py-2.5">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((i) => (
              <tr key={i.id} className="border-t border-line">
                <td className="px-3 py-2.5 font-semibold">{i.name}</td>
                <td className="px-3 py-2.5">{i.email}</td>
                <td className="px-3 py-2.5">
                  <select className="input w-auto py-1" value={i.maxLevel ?? 1} aria-label={t('account.teaches')} onChange={(e) => setMaxLevel(i, Number(e.target.value))}>
                    {LEVELS.map((n) => <option key={n} value={n}>{n}. {t(`levels.${n}`)}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2.5">
                  {confirmId === i.id
                    ? <button type="button" className="btn-danger btn-sm" onClick={() => remove(i)}>{t('common.confirmRemove')}</button>
                    : <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirmId(i.id)}>{t('common.remove')}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {confirmId && <p className="text-sm text-signal-600">{t('admin.removeInstructorWarning')}</p>}

      <section className="card">
        <h2 className="h2">{t('admin.addInstructor')}</h2>
        <p className="text-sm text-gray-500">{t('admin.addInstructorHint')}</p>
        <form onSubmit={add} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="field">{t('common.name')}<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label className="field">{t('common.email')}<input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
            <label className="field">{t('account.teaches')}
              <select className="input" value={form.maxLevel} onChange={(e) => setForm({ ...form, maxLevel: Number(e.target.value) })}>
                {LEVELS.map((n) => <option key={n} value={n}>{n}. {t(`levels.${n}`)}</option>)}
              </select>
            </label>
          </div>
          <div><button className="btn" type="submit">{t('admin.addInstructor')}</button></div>
        </form>
      </section>
    </>
  );
}
