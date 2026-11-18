// Admin > Sessions: add trainings to the calendar, see the next ones.
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api.js';
import { LEVELS } from '../../lib/levels.js';
import { addDays, todayISO } from '../../lib/dates.js';
import SessionCard from '../SessionCard.jsx';

export default function SessionsTab({ feedback }) {
  const { t } = useTranslation();
  const [sessions, setSessions] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [form, setForm] = useState({ date: todayISO(), start: '17:00', end: '18:30', level: 1, instructorId: '', capacity: 12 });

  const load = useCallback(async () => {
    try {
      const today = todayISO();
      const [s, i] = await Promise.all([api(`/sessions?from=${today}&to=${addDays(today, 14)}`), api('/instructors')]);
      setSessions(s);
      setInstructors(i);
    } catch (err) { feedback.fail(err); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function add(e) {
    e.preventDefault();
    try {
      await api('/sessions', { method: 'POST', body: { ...form, instructorId: Number(form.instructorId || instructors[0]?.id) } });
      feedback.ok(t('admin.sessionAdded'));
      load();
    } catch (err) { feedback.fail(err); }
  }

  return (
    <>
      <section className="card">
        <h2 className="h2">{t('admin.addSession')}</h2>
        <form onSubmit={add} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <label className="field">{t('common.date')}<input className="input" type="date" name="date" value={form.date} onChange={update} required /></label>
            <label className="field">{t('common.start')}<input className="input" type="time" name="start" value={form.start} onChange={update} required /></label>
            <label className="field">{t('common.end')}<input className="input" type="time" name="end" value={form.end} onChange={update} required /></label>
            <label className="field">{t('common.capacity')}<input className="input" type="number" min="1" max="60" name="capacity" value={form.capacity} onChange={update} /></label>
            <label className="field">{t('common.level')}
              <select className="input" name="level" value={form.level} onChange={update}>
                {LEVELS.map((n) => <option key={n} value={n}>{n}. {t(`levels.${n}`)}</option>)}
              </select>
            </label>
            <label className="field">{t('common.instructor')}
              <select className="input" name="instructorId" value={form.instructorId} onChange={update}>
                {instructors.map((i) => <option key={i.id} value={i.id}>{i.name} · {t('account.teaches')} {t(`levels.${i.maxLevel}`)}</option>)}
              </select>
            </label>
          </div>
          <div><button className="btn" type="submit">{t('admin.addSession')}</button></div>
        </form>
      </section>

      <section className="card">
        <h2 className="h2">{t('home.upcoming')}</h2>
        {sessions.map((s) => <SessionCard key={s.id} session={s} showDate onChange={(m) => { feedback.ok(m); load(); }} />)}
      </section>
    </>
  );
}
