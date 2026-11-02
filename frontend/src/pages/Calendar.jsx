// Calendar page: month grid + list of the selected day's trainings (instructor + who signed up).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { errorText } from '../lib/errors.js';
import { capitalize, formatDate, iso, locale, todayISO } from '../lib/dates.js';
import Alert from '../components/Alert.jsx';
import SessionCard from '../components/SessionCard.jsx';

const levelBorder = { 1: 'border-pitch-100', 2: 'border-pitch-500/50', 3: 'border-pitch-500', 4: 'border-pitch-700' };

export default function Calendar() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const today = todayISO();
  const [month, setMonth] = useState(today.slice(0, 7)); // "2026-10"
  const [selected, setSelected] = useState(today);
  const [sessions, setSessions] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [year, monthNum] = month.split('-').map(Number);
  const firstDay = new Date(year, monthNum - 1, 1);
  const daysInMonth = new Date(year, monthNum, 0).getDate();
  const blanks = (firstDay.getDay() + 6) % 7; // Monday first

  const load = useCallback(async () => {
    try {
      setSessions(await api(`/sessions?from=${month}-01&to=${month}-31`));
    } catch (err) {
      setError(errorText(t, err));
    }
  }, [month, t]);

  useEffect(() => { load(); }, [load]);

  // Group sessions by date: { "2026-10-26": [ ... ] }
  const byDate = useMemo(() => sessions.reduce((acc, s) => {
    (acc[s.date] ||= []).push(s);
    return acc;
  }, {}), [sessions]);

  function changeMonth(step) {
    setMessage('');
    if (step === 0) { setMonth(today.slice(0, 7)); setSelected(today); return; }
    const d = new Date(year, monthNum - 1 + step, 1);
    setMonth(iso(d).slice(0, 7));
    setSelected(iso(d));
  }

  const weekdays = [...Array(7)].map((_, i) => new Date(2026, 9, 26 + i).toLocaleDateString(locale(i18n.language), { weekday: 'short' }));
  const isMine = (s) => s.instructor.id === user.id || s.signups.some((x) => x.userId === user.id);
  const daySessions = byDate[selected] || [];

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="h1">{t('calendar.title')}</h1>
        <p className="text-gray-500">{t('calendar.lead')}</p>
      </div>
      <Alert type="error">{error}</Alert>
      <Alert>{message}</Alert>

      <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <section className="card">
          <div className="flex items-center justify-between gap-2">
            <button type="button" className="btn-ghost btn-sm" onClick={() => changeMonth(-1)} aria-label={t('calendar.prev')}>←</button>
            <h2 className="h2">{capitalize(firstDay.toLocaleDateString(locale(i18n.language), { month: 'long', year: 'numeric' }))}</h2>
            <div className="flex gap-1.5">
              <button type="button" className="btn-ghost btn-sm" onClick={() => changeMonth(0)}>{t('common.today')}</button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => changeMonth(1)} aria-label={t('calendar.next')}>→</button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {weekdays.map((w) => <div key={w} className="py-1 text-center text-xs font-semibold uppercase text-gray-500">{w}</div>)}
            {[...Array(blanks)].map((_, i) => <div key={`b${i}`} />)}
            {[...Array(daysInMonth)].map((_, i) => {
              const date = `${month}-${String(i + 1).padStart(2, '0')}`;
              const list = byDate[date] || [];
              const isSelected = date === selected;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => { setSelected(date); setMessage(''); }}
                  aria-pressed={isSelected}
                  className={`flex min-h-[52px] min-w-0 flex-col gap-1 rounded-lg border p-1.5 text-left sm:min-h-[80px]
                    ${isSelected ? 'border-2 border-pitch-600 bg-pitch-50' : 'border-line bg-field hover:border-pitch-500'}
                    ${date < today ? 'opacity-60' : ''}`}
                >
                  <span className={`self-start text-sm font-semibold tabular-nums ${date === today ? 'rounded bg-ink px-1.5 text-white' : ''}`}>{i + 1}</span>
                  {/* desktop: short labels */}
                  <span className="hidden flex-col gap-0.5 sm:flex">
                    {list.map((s) => (
                      <span key={s.id} className={`truncate border-l-[3px] pl-1 text-[11px] leading-tight ${levelBorder[s.level]} ${isMine(s) ? 'font-bold' : ''}`}>
                        {s.start} {t(`levels.${s.level}`)}
                      </span>
                    ))}
                  </span>
                  {/* phone: dots */}
                  <span className="flex flex-wrap gap-0.5 sm:hidden">
                    {list.map((s) => <i key={s.id} className={`h-1.5 w-1.5 rounded-full ${isMine(s) ? 'bg-ink' : 'bg-pitch-500'}`} />)}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-gray-500">{t('calendar.legend')}</p>
        </section>

        <section className="card" aria-live="polite">
          <div>
            <span className="label">{capitalize(formatDate(selected, i18n.language, { weekday: 'long' }))}</span>
            <h2 className="h2">{formatDate(selected, i18n.language, { day: 'numeric', month: 'long' })}</h2>
          </div>
          {daySessions.length
            ? daySessions.map((s) => <SessionCard key={s.id} session={s} onChange={(msg) => { setMessage(msg); load(); }} />)
            : <p className="text-gray-500">{t('calendar.noSessions')}</p>}
        </section>
      </div>
    </>
  );
}
