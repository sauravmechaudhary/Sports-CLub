// One longsword training: time, level, instructor, who signed up, and the right button for the user's role.
//   member     -> Sign up / Cancel
//   instructor -> tick who attended (own sessions)
//   admin      -> tick attendance, remove session
// After any change it calls onChange(message) so the page can reload and show the message.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { errorText } from '../lib/errors.js';
import { capitalize, formatDate, todayISO } from '../lib/dates.js';
import LevelBadge from './LevelBadge.jsx';

export default function SessionCard({ session: s, showDate = false, showMembers = true, onChange }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  const isPast = s.date < todayISO();
  const signedUp = s.signups.some((x) => x.userId === user.id);
  const full = s.signups.length >= s.capacity;
  const myClass = user.role === 'instructor' && s.instructor.id === user.id;
  const canMarkAttendance = myClass || user.role === 'admin';

  async function run(action, message) {
    setBusy(true);
    setError('');
    try {
      await action();
      onChange?.(message);
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }

  const join = () => run(() => api(`/sessions/${s.id}/signup`, { method: 'POST' }),
    t('calendar.joined', { date: formatDate(s.date, i18n.language) }));
  const leave = () => run(() => api(`/sessions/${s.id}/signup`, { method: 'DELETE' }), t('calendar.left'));
  const remove = () => run(() => api(`/sessions/${s.id}`, { method: 'DELETE' }), t('calendar.removed'));
  const toggleAttended = (userId, attended) =>
    run(() => api(`/sessions/${s.id}/attendance`, { method: 'PATCH', body: { userId, attended } }), '');

  let action = null;
  if (user.role === 'member') {
    if (isPast) action = <span className="pill bg-gray-200 text-gray-600">{t('calendar.past')}</span>;
    else if (signedUp) action = <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={leave}>{t('calendar.leave')}</button>;
    else if (user.level < s.level) action = <span className="pill bg-gray-200 text-gray-600">{t('calendar.needsLevel', { level: t(`levels.${s.level}`) })}</span>;
    else if (full) action = <span className="pill bg-red-100 text-red-700">{t('calendar.full')}</span>;
    else action = <button type="button" className="btn btn-sm" disabled={busy} onClick={join}>{t('calendar.join')}</button>;
  } else if (myClass) {
    action = <span className="pill bg-pitch-100 text-pitch-700">{t('calendar.yours')}</span>;
  } else if (user.role === 'admin' && !isPast) {
    action = confirming
      ? <button type="button" className="btn-danger btn-sm" disabled={busy} onClick={remove}>{t('common.confirmRemove')}</button>
      : <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirming(true)}>{t('common.remove')}</button>;
  }

  return (
    <div className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-line py-4 first:border-t-0 first:pt-0 sm:grid-cols-[auto_1fr_auto] ${signedUp || myClass ? 'pl-3 shadow-[inset_3px_0_0_#c8a45c]' : ''}`}>
      <div className="font-display text-xl font-bold leading-tight tabular-nums">
        {s.start}
        <small className="block font-sans text-xs font-medium text-gray-500">
          {showDate ? capitalize(formatDate(s.date, i18n.language)) : `– ${s.end}`}
        </small>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="font-display text-xl font-bold">{t('sport')}</h3>
          <LevelBadge level={s.level} />
        </div>
        <p className="text-sm text-gray-500">
          {t('common.instructor')}: <b className="text-ink">{s.instructor.name}</b> ·{' '}
          <span className="tabular-nums">{t('common.spots', { a: s.signups.length, b: s.capacity })}</span>
        </p>

        {showMembers && (
          <div className="flex flex-col gap-1">
            <span className="label">{t('calendar.signedUp')}</span>
            {s.signups.length === 0 && <span className="text-sm text-gray-500">{t('common.nobody')}</span>}
            <div className="flex flex-wrap gap-1.5">
              {s.signups.map((m) =>
                canMarkAttendance && isPast ? (
                  <label key={m.userId} className="flex cursor-pointer items-center gap-1.5 rounded-md bg-field px-2 py-0.5 text-sm">
                    <input type="checkbox" checked={m.attended} disabled={busy} onChange={(e) => toggleAttended(m.userId, e.target.checked)} />
                    {m.name}
                  </label>
                ) : (
                  <span key={m.userId} className={`rounded-md px-2 py-0.5 text-sm ${m.userId === user.id ? 'bg-pitch-500 text-ink' : 'bg-field'}`}>{m.name}</span>
                ))}
            </div>
            {canMarkAttendance && isPast && s.signups.length > 0 && <span className="text-xs text-gray-500">{t('calendar.attendanceHint')}</span>}
          </div>
        )}
        {error && <p className="text-sm font-semibold text-red-700">{error}</p>}
      </div>

      <div className="col-span-2 flex items-center sm:col-span-1 sm:flex-col sm:items-end">{action}</div>
    </div>
  );
}
