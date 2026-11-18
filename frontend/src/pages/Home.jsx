// Home page. Shows different things for member, instructor and admin.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { errorText } from '../lib/errors.js';
import { addDays, capitalize, locale, todayISO } from '../lib/dates.js';
import Alert from '../components/Alert.jsx';
import SessionCard from '../components/SessionCard.jsx';
import { LevelMeter } from '../components/LevelBadge.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { MAX_LEVEL } from '../lib/levels.js';
import StatCards from '../components/StatCards.jsx';

export default function Home() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const today = todayISO();
      setSessions(await api(`/sessions?from=${today}&to=${addDays(today, 30)}`));
      if (user.role === 'admin') setStats(await api('/admin/stats'));
      else setRequests(await api('/level-requests'));
    } catch (err) {
      setError(errorText(t, err));
    }
  }, [user.role, t]);

  useEffect(() => { load(); }, [load]);

  const onChange = (msg) => { setMessage(msg); load(); };
  const firstName = user.name.split(' ')[0];
  const todayText = capitalize(new Date().toLocaleDateString(locale(i18n.language), { weekday: 'long', day: 'numeric', month: 'long' }));

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="label">{todayText}</span>
        <h1 className="h1">{t('home.hi', { name: firstName })}</h1>
        <p className="text-gray-500">{t(`home.lead.${user.role}`)}</p>
      </div>
      <Alert type="error">{error}</Alert>
      <Alert>{message}</Alert>

      {user.role === 'member' && <MemberHome user={user} sessions={sessions} requests={requests} onChange={onChange} />}
      {user.role === 'instructor' && <InstructorHome user={user} sessions={sessions} requests={requests} onChange={onChange} />}
      {user.role === 'admin' && (
        <>
          {stats && <StatCards stats={stats} />}
          <section className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="h2">{t('home.upcoming')}</h2>
              <Link to="/admin" className="btn-ghost btn-sm">{t('home.goAdmin')}</Link>
            </div>
            {sessions.slice(0, 5).map((s) => <SessionCard key={s.id} session={s} showDate showMembers={false} onChange={onChange} />)}
          </section>
        </>
      )}
    </>
  );
}

function MemberHome({ user, sessions, requests, onChange }) {
  const { t } = useTranslation();
  const mine = sessions.filter((s) => s.signups.some((x) => x.userId === user.id)).slice(0, 5);
  const open = sessions.filter((s) => s.level === user.level && !s.signups.some((x) => x.userId === user.id) && s.signups.length < s.capacity).slice(0, 3);
  const openRequest = requests.find((r) => r.status === 'pending' || r.status === 'verified');

  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <section className="card">
          <span className="label">{t('home.yourLevel')}</span>
          <h2 className="h2">{t(`levels.${user.level}`)}</h2>
          <LevelMeter level={user.level} />
          {user.level < MAX_LEVEL ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {openRequest ? <StatusPill status={openRequest.status} /> : <span className="text-gray-500">{t('home.levelupCta')}</span>}
              <Link to="/account" className="btn-ghost btn-sm">{t('home.levelupGo')}</Link>
            </div>
          ) : <p className="text-gray-500">{t('account.atTop')}</p>}
        </section>
        <section className="card">
          <h2 className="h2">{t('home.openForYou')}</h2>
          {open.length ? open.map((s) => <SessionCard key={s.id} session={s} showDate showMembers={false} onChange={onChange} />)
            : <p className="text-gray-500">{t('calendar.noSessions')}</p>}
        </section>
      </div>
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">{t('home.nextUp')}</h2>
          <Link to="/calendar" className="btn-ghost btn-sm">{t('home.openCalendar')}</Link>
        </div>
        {mine.length ? mine.map((s) => <SessionCard key={s.id} session={s} showDate onChange={onChange} />)
          : <p className="text-gray-500">{t('home.noneUpcoming')}</p>}
      </section>
    </>
  );
}

function InstructorHome({ user, sessions, requests, onChange }) {
  const { t } = useTranslation();
  const mine = sessions.filter((s) => s.instructor.id === user.id).slice(0, 6);
  const pending = requests.filter((r) => r.status === 'pending').length;

  return (
    <>
      {pending > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-l-4 border-pitch-600 bg-pitch-50 px-4 py-3">
          <span className="font-medium">{t('home.pendingVerify', { count: pending })}</span>
          <Link to="/account" className="btn btn-sm">{t('home.review')}</Link>
        </div>
      )}
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">{t('home.yourSessions')}</h2>
          <Link to="/calendar" className="btn-ghost btn-sm">{t('home.openCalendar')}</Link>
        </div>
        {mine.length ? mine.map((s) => <SessionCard key={s.id} session={s} showDate onChange={onChange} />)
          : <p className="text-gray-500">{t('calendar.noSessions')}</p>}
      </section>
    </>
  );
}
