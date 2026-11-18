// Login + sign-up page.
// Layout: left = club panel with the sword photo, right = email form first, then Google / Facebook / Apple.
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { DEV_AUTH } from '../lib/firebase.js';
import { api, USE_MOCK } from '../lib/api.js';
import { resetMockData } from '../mock/mockApi.js';
import { errorText } from '../lib/errors.js';
import Alert from '../components/Alert.jsx';
import LanguageSwitch from '../components/LanguageSwitch.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import PasswordChecklist from '../components/PasswordChecklist.jsx';
import { isStrongPassword } from '../lib/passwordRules.js';
import { LEVELS } from '../lib/levels.js';

const icons = {
  google: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.7 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7.1l3.6 2.8C6.6 7.3 9.1 5.4 12 5.4z" /></svg>
  ),
  facebook: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1877F2" /><path fill="#fff" d="M13.4 22.9v-7.7H16l.4-3h-3v-1.9c0-.9.3-1.5 1.5-1.5h1.6V6.1a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4v2.2H7.7v3h2.6v7.7z" /></svg>
  ),
  apple: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9s-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6s1.8-.8 3.3-.8 2 .8 3.4.8 2.2-1.3 3.1-2.5a11 11 0 0 0 1.4-2.9 4.5 4.5 0 0 1-2.6-4.1zM13.9 5c.7-.9 1.2-2 1.1-3.2a4.8 4.8 0 0 0-3.2 1.6 4.5 4.5 0 0 0-1.1 3.1c1.2.1 2.4-.6 3.2-1.5z" /></svg>
  ),
};

// Heights of the staircase steps (Beginner -> Advanced), in pixels. One number per level.
const STEP_HEIGHTS = [22, 43, 64];

// popup = shown inside the pop-up on Home / About us / Contact us (see components/public/AuthPopup.jsx)
export default function Login({ popup = false, initialTab }) {
  const { t } = useTranslation();
  const { user, login, signup, loginWith, resetPassword, authError } = useAuth();
  // Opens on "Create account" when the link was /login?tab=signup (the "Join the club" buttons)
  const [tab, setTab] = useState(initialTab || (new URLSearchParams(window.location.search).get('tab') === 'signup' ? 'signup' : 'login')); // 'login' | 'signup'
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [devUsers, setDevUsers] = useState([]);
  const [showAllDev, setShowAllDev] = useState(false);
  
  // Dev mode: load the demo people so you can log in with one click.
  useEffect(() => {
    if (DEV_AUTH) api('/dev/users').then(setDevUsers).catch(() => setDevUsers([]));
  }, []);

  useEffect(() => { if (authError) setError(errorText(t, authError)); }, [authError, t]);

  if (user) return <Navigate to="/dashboard" replace />;

  const isLogin = tab === 'login';
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  function switchTab(name) {
    setTab(name);
    setError('');
    setInfo('');
  }

  // Runs a login action, shows a translated error if it fails.
  async function handle(action) {
    setBusy(true);
    setError('');
    setInfo('');
    try { await action(); } catch (err) { setError(errorText(t, err)); } finally { setBusy(false); }
  }

  function onSubmit(e) {
    e.preventDefault();
    if (isLogin) {
      handle(() => login(form.email, form.password));
      return;
    }
    // New account: the password must meet every rule in src/lib/passwordRules.js
    if (!isStrongPassword(form.password)) {
      setInfo('');
      setError(t('errors.weak_password'));
      return;
    }
    handle(() => signup(form.name, form.email, form.password));
  }

  function forgotPassword() {
    if (!form.email) {
      setInfo('');
      setError(t('errors.email_first'));
      return;
    }
    handle(async () => {
      await resetPassword(form.email);
      setInfo(t('auth.resetSent', { email: form.email }));
    });
  }

  // Demo list: one person of each role, or everyone after "Show all".
  const shownDevUsers = showAllDev
    ? devUsers
    : ['admin', 'instructor', 'member'].map((role) => devUsers.find((u) => u.role === role)).filter(Boolean);

  const tabClass = (name) =>
    `-mb-px border-b-[3px] px-3.5 py-2.5 font-semibold ${tab === name ? 'border-pitch-500 text-ink' : 'border-transparent text-gray-500 hover:text-ink'}`;

  return (
        <div className={popup ? '' : 'min-h-screen bg-navy px-3 py-3 sm:px-4 sm:py-6'}>
      {/* In the pop-up, AuthPopup.jsx shows this top row instead */}
      {!popup && (
        <div className="mx-auto mb-3 flex max-w-5xl items-center justify-between text-white sm:mb-4">
          <Link to="/" className="back-btn">← {t('public.backHome')}</Link>
          <LanguageSwitch dark />
        </div>
      )}

      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl bg-white shadow-[0_30px_80px_rgba(0,0,0,0.55)] md:grid-cols-[1.1fr_1fr]">
        {/* ---------- Left: club panel ---------- */}
        <div className="relative overflow-hidden bg-navy text-white md:min-h-[600px]">
          {/* Sword photo (public/login-bg.avif). Phone: a strip under the text. Desktop: bottom of the panel. */}
          <img
            src="/login-bg.avif"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-[70px] w-[130%] max-w-none select-none md:-bottom-4 md:-left-[6%] md:top-auto md:w-[150%]"
          />
          {/* Dark at the top so the text is easy to read, lighter where the sword is. */}
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(180deg, rgba(11,16,32,1) 0%, rgba(11,16,32,0.85) 40%, rgba(11,16,32,0.25) 70%, rgba(11,16,32,0.55) 100%)' }}
          />

          <div className="relative flex flex-col gap-7 px-5 pt-6 sm:px-9 sm:pt-9">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-pitch-500">{t('auth.eyebrow')}</span>
              {/* Clicking the club name goes to the public Home page */}
              <h1 className="mb-3 mt-2 font-display text-[2.6rem] font-bold uppercase leading-[0.95] sm:text-6xl">
                <Link to="/" className="hover:text-pitch-500">{t('brand')}</Link>
              </h1>
              <p className="max-w-[32ch] text-base leading-relaxed text-white/90 sm:text-lg">{t('auth.lead')}</p>
            </div>

            {/* Level staircase: desktop only, there is no room for it on a phone. */}
            <div className="hidden max-w-sm flex-col gap-2.5 md:flex">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70">{t('auth.levelsTitle')}</span>
              <div className="grid grid-cols-3 items-end gap-1.5">
                {LEVELS.map((level) => (
                  <div key={level} className="flex flex-col gap-1.5">
                    <i className="block rounded-t bg-gradient-to-b from-pitch-500 to-pitch-500/35" style={{ height: STEP_HEIGHTS[level - 1] }} />
                    <span className="text-[13px] font-semibold">{t(`levels.${level}`)}</span>
                  </div>
                ))}
              </div>
              <p className="text-[13px] text-white/70">{t('auth.levelsNote')}</p>
            </div>
          </div>

          {/* Phone only: empty space so the sword strip shows under the text. */}
          <div className="h-[140px] md:hidden" />
        </div>

        {/* ---------- Right: forms ---------- */}
        <div className="flex flex-col justify-center gap-4 p-5 sm:p-9">
          <div className="flex gap-1 border-b border-line" role="tablist">
            <button type="button" role="tab" aria-selected={isLogin} className={tabClass('login')} onClick={() => switchTab('login')}>{t('auth.login')}</button>
            <button type="button" role="tab" aria-selected={!isLogin} className={tabClass('signup')} onClick={() => switchTab('signup')}>{t('auth.signup')}</button>
          </div>

          <Alert type="error">{error}</Alert>
          <Alert>{info}</Alert>

          {/* 1. Email + password */}
          <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
            {!isLogin && (
              <label className="field">{t('common.name')}
                <input className="input" name="name" value={form.name} onChange={update} required autoComplete="name" />
              </label>
            )}
            <label className="field">{t('common.email')}
              <input className="input" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" placeholder={t('auth.emailPlaceholder')} />
            </label>
            {/* Password with the eye button (src/components/PasswordInput.jsx).
                In dev mode any password works, because the fake backend does not check it. */}
            <div className="flex flex-col gap-1.5">
              <label className="field">{t('common.password')}
                <PasswordInput
                  name="password"
                  value={form.password}
                  onChange={update}
                  required
                  minLength={isLogin ? undefined : 8}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                />
              </label>
              {isLogin ? (
                <button type="button" onClick={forgotPassword} className="self-end text-[13px] font-semibold text-pitch-600 hover:underline">
                  {t('auth.forgot')}
                </button>
              ) : (
                <PasswordChecklist password={form.password} />
              )}
            </div>
            <button className="btn py-2.5" type="submit" disabled={busy}>{isLogin ? t('auth.loginBtn') : t('auth.signupBtn')}</button>
          </form>

          {/* 2. Other ways to log in */}
          <div className="flex items-center gap-3 text-[13px] text-gray-500 before:flex-1 before:border-t before:border-line after:flex-1 after:border-t after:border-line">
            {t('auth.orContinue')}
          </div>
          <div className="grid gap-2">
            {['google'].map((p) => (
              <button key={p} type="button" className="btn-ghost bg-white py-2.5" disabled={busy} onClick={() => handle(() => loginWith(p))}>
                {icons[p]}{t(`auth.${p}`)}
              </button>
            ))}
          </div>

          {/* 3. Switch between log in and create account */}
          <p className="text-center text-[13px] text-gray-500">
            {isLogin ? t('auth.newHere') : t('auth.haveAccount')}{' '}
            <button type="button" className="font-semibold text-pitch-600 hover:underline" onClick={() => switchTab(isLogin ? 'signup' : 'login')}>
              {isLogin ? t('auth.createLink') : t('auth.loginLink')}
            </button>
          </p>

          {/* Dev mode only: click a demo person to log in. Not shown with real Firebase login. */}
          {DEV_AUTH && devUsers.length > 0 && isLogin && (
            <div className="flex flex-col gap-2 rounded-lg border border-dashed border-line p-3">
              <span className="label">{t('auth.devTitle')}</span>
              <p className="text-xs text-gray-500">{t('auth.devHint')}</p>
              <div className="flex flex-wrap gap-1.5">
                {shownDevUsers.map((u) => (
                  <button key={u.email} type="button" className="rounded-md bg-field px-2 py-1 text-left text-xs hover:bg-pitch-100" onClick={() => handle(() => login(u.email))}>
                    <b>{u.name}</b> · {t(`roles.${u.role}`)}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <button type="button" className="text-xs font-semibold text-pitch-600 underline" onClick={() => setShowAllDev(!showAllDev)}>
                  {showAllDev ? t('auth.showFewer') : t('auth.showAll', { count: devUsers.length })}
                </button>
                {USE_MOCK && (
                  <button type="button" className="text-xs text-gray-500 underline"
                    onClick={() => { resetMockData(); setInfo(t('auth.resetDone')); api('/dev/users').then(setDevUsers); }}>
                    {t('auth.resetDemo')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
