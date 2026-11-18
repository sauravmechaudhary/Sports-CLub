// Account page: profile + level-up (member) or verification requests (instructor).
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { errorText } from '../lib/errors.js';
import { formatDate, iso } from '../lib/dates.js';
import Alert from '../components/Alert.jsx';
import LevelBadge, { LevelMeter } from '../components/LevelBadge.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { MAX_LEVEL } from '../lib/levels.js';

export default function Account() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const feedback = { ok: (m) => { setError(''); setMessage(m); }, fail: (err) => { setMessage(''); setError(errorText(t, err)); } };

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="h1">{t('account.title')}</h1>
        <p className="text-gray-500">{user.name} · {user.email}</p>
      </div>
      <Alert type="error">{error}</Alert>
      <Alert>{message}</Alert>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <Profile feedback={feedback} />
        {user.role === 'member' && <LevelUp feedback={feedback} />}
        {user.role === 'instructor' && <VerifyRequests feedback={feedback} />}
        {user.role === 'admin' && (
          <section className="card">
            <h2 className="h2">{t('admin.title')}</h2>
            <p className="text-gray-500">{t('admin.lead')}</p>
            <div><Link to="/admin" className="btn">{t('home.goAdmin')}</Link></div>
          </section>
        )}
      </div>
    </>
  );
}

function Profile({ feedback }) {
  const { t, i18n } = useTranslation();
  const { user, refresh } = useAuth();
  const [name, setName] = useState(user.name);

  async function save(e) {
    e.preventDefault();
    try {
      await api('/me', { method: 'PATCH', body: { name } });
      await refresh();
      feedback.ok(t('common.saved'));
    } catch (err) { feedback.fail(err); }
  }

  return (
    <section className="card">
      <h2 className="h2">{t('account.profile')}</h2>
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="label">{t('account.role')}</dt><dd className="font-semibold">{t(`roles.${user.role}`)}</dd></div>
        {user.role === 'member' && <div><dt className="label">{t('common.level')}</dt><dd><LevelBadge level={user.level} /></dd></div>}
        {user.role === 'instructor' && (
          <>
            <div><dt className="label">{t('account.teaches')}</dt><dd><LevelBadge level={user.maxLevel} /></dd></div>
          </>
        )}
        <div><dt className="label">{t('account.memberSince')}</dt>
          <dd className="tabular-nums">{formatDate(iso(new Date(user.createdAt)), i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}</dd></div>
      </dl>
      <form onSubmit={save} className="flex flex-col gap-3">
        <label className="field">{t('common.name')}<input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label className="field">{t('common.email')}<input className="input opacity-70" value={user.email} disabled /></label>
        <p className="text-xs text-gray-500">{t('account.emailNote')}</p>
        <div><button className="btn" type="submit">{t('common.save')}</button></div>
      </form>
    </section>
  );
}

// Member: ask an instructor to verify, then wait for admin approval.
function LevelUp({ feedback }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [form, setForm] = useState({ instructorId: '', note: '' });

  const load = useCallback(async () => {
    try {
      const [reqs, ins] = await Promise.all([api('/level-requests'), api('/instructors')]);
      setRequests(reqs);
      setInstructors(ins);
    } catch (err) { feedback.fail(err); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  const nextLevel = user.level + 1;
  const canVerify = instructors.filter((i) => (i.maxLevel ?? 0) >= nextLevel);
  const open = requests.find((r) => r.status === 'pending' || r.status === 'verified');
  const history = requests.filter((r) => r !== open);

  async function send(e) {
    e.preventDefault();
    const instructorId = Number(form.instructorId || canVerify[0]?.id);
    try {
      await api('/level-requests', { method: 'POST', body: { instructorId, note: form.note } });
      feedback.ok(t('account.sent', { name: canVerify.find((i) => i.id === instructorId)?.name }));
      setForm({ instructorId: '', note: '' });
      load();
    } catch (err) { feedback.fail(err); }
  }

  async function withdraw(id) {
    try {
      await api(`/level-requests/${id}`, { method: 'DELETE' });
      feedback.ok(t('account.withdrawn'));
      load();
    } catch (err) { feedback.fail(err); }
  }

  const step = (done, now) => `border-t-4 pt-2 text-sm font-semibold ${done ? 'border-pitch-600 text-ink' : now ? 'border-signal-600 text-signal-600' : 'border-line text-gray-500'}`;

  return (
    <section className="card">
      <h2 className="h2">{t('account.levelupTitle')}</h2>
      <p className="text-gray-500">{t('account.levelupLead')}</p>
      <LevelMeter level={user.level} />

      {user.level >= MAX_LEVEL && <p>{t('account.atTop')}</p>}

      {user.level < MAX_LEVEL && open && (
        <div className="flex flex-col gap-2.5 rounded-lg border border-line bg-field p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b>{t(`levels.${open.fromLevel}`)} → {t(`levels.${open.toLevel}`)}</b>
            <StatusPill status={open.status} />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div className={step(true)}>{t('account.stepRequested')}</div>
            <div className={step(open.status === 'verified', open.status === 'pending')}>{t('account.stepVerified')}</div>
            <div className={step(false, open.status === 'verified')}>{t('account.stepApproved')}</div>
          </div>
          <p className="text-sm text-gray-500">
            {open.status === 'verified' ? t('account.verifiedBy', { name: open.instructor.name }) : t('account.asked', { name: open.instructor.name })}
          </p>
          {open.note && <p className="text-sm">“{open.note}”</p>}
          {open.status === 'pending' && <div><button type="button" className="btn-ghost btn-sm" onClick={() => withdraw(open.id)}>{t('account.withdraw')}</button></div>}
        </div>
      )}

      {user.level < MAX_LEVEL && !open && (canVerify.length ? (
        <form onSubmit={send} className="flex flex-col gap-3">
          <div className="field">{t('account.toLevel')}<LevelBadge level={nextLevel} /></div>
          <label className="field">{t('account.pickInstructor')}
            <select className="input" value={form.instructorId} onChange={(e) => setForm({ ...form, instructorId: e.target.value })}>
              {canVerify.map((i) => <option key={i.id} value={i.id}>{i.name} · {t('account.teaches')} {t(`levels.${i.maxLevel}`)}</option>)}
            </select>
          </label>
          <label className="field">{t('account.note')}
            <textarea className="input min-h-[90px]" value={form.note} placeholder={t('account.notePlaceholder')} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          <div><button className="btn" type="submit">{t('account.send')}</button></div>
        </form>
      ) : <p className="text-gray-500">{t('account.noInstructor', { level: t(`levels.${nextLevel}`) })}</p>)}

      {history.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="label">{t('account.history')}</span>
          {history.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="tabular-nums">{t(`levels.${r.fromLevel}`)} → {t(`levels.${r.toLevel}`)} · {formatDate(iso(new Date(r.createdAt)), i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <StatusPill status={r.status} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// Instructor: verify or decline members who asked them.
function VerifyRequests({ feedback }) {
  const { t, i18n } = useTranslation();
  const [requests, setRequests] = useState([]);

  const load = useCallback(async () => {
    try { setRequests((await api('/level-requests')).filter((r) => r.status === 'pending')); } catch (err) { feedback.fail(err); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(r, action) {
    try {
      await api(`/level-requests/${r.id}/${action}`, { method: 'PATCH' });
      feedback.ok(action === 'verify' ? t('account.verified', { name: r.member.name }) : t('account.declined'));
      load();
    } catch (err) { feedback.fail(err); }
  }

  return (
    <section className="card">
      <h2 className="h2">{t('account.verifyTitle')}</h2>
      <p className="text-gray-500">{t('account.verifyLead')}</p>
      {requests.length === 0 && <p className="text-gray-500">{t('account.noneVerify')}</p>}
      {requests.map((r) => (
        <div key={r.id} className="flex flex-col gap-2.5 rounded-lg border border-line bg-field p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b>{r.member.name}</b>
            <span className="text-sm text-gray-500 tabular-nums">{formatDate(iso(new Date(r.createdAt)), i18n.language)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2"><LevelBadge level={r.fromLevel} /><span className="text-gray-500">→</span><LevelBadge level={r.toLevel} /></div>
          <p className="text-sm text-gray-500">{t('account.attendedCount', { count: r.attendedCount })}</p>
          {r.note && <p className="text-sm">“{r.note}”</p>}
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm" onClick={() => act(r, 'verify')}>{t('account.verify')}</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => act(r, 'decline')}>{t('account.decline')}</button>
          </div>
        </div>
      ))}
    </section>
  );
}
