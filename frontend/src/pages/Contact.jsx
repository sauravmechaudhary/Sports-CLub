// Public "Contact us" page. Anyone can send a message; it shows up in Admin > Messages.
// If the person is logged in, name and email are filled in for them.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { errorText } from '../lib/errors.js';
import Alert from '../components/Alert.jsx';
import ClubMap from '../components/public/ClubMap.jsx';
import { Section, SectionHead, FaqGrid } from '../components/public/Sections.jsx';
import { CLUB } from '../data/clubInfo.js';

export default function Contact() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const empty = { name: user?.name || '', email: user?.email || '', topic: 'general', text: '' };
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api('/messages', { method: 'POST', body: form });
      setMessage(t('contact.sent'));
      setForm(empty);
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusy(false);
    }
  }

  const info = [
    { label: t('contact.address'), value: <>{CLUB.street}<br />{CLUB.city}</> },
    { label: t('common.email'), value: CLUB.email },
    { label: t('contact.phone'), value: CLUB.phone },
    { label: t('contact.hours'), value: t('contact.hoursValue') },
  ];

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-14 sm:px-6 sm:py-16">
          <span className="kicker">{t('public.nav.contact')}</span>
          <h1 className="font-serif text-4xl font-semibold leading-tight sm:text-5xl">{t('public.contact.title')}</h1>
          <p className="max-w-xl text-lg text-gray-500">{t('contact.lead')}</p>
        </div>
      </header>

      <Section>
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.05fr]">
          {/* Left: details + map */}
          <div className="flex flex-col gap-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              {info.map((i) => (
                <div key={i.label} className="rounded-2xl border border-line bg-white p-5">
                  <span className="kicker">{i.label}</span>
                  <p className="mt-2 font-semibold leading-snug">{i.value}</p>
                </div>
              ))}
            </div>
            <ClubMap />
          </div>

          {/* Right: message form */}
          <div className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-6 sm:p-7">
            <h2 className="font-serif text-2xl font-semibold">{t('public.contact.formTitle')}</h2>
            <Alert type="error">{error}</Alert>
            <Alert>{message}</Alert>
            <form onSubmit={send} className="flex flex-col gap-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="field">{t('common.name')}<input className="input" name="name" value={form.name} onChange={update} required autoComplete="name" /></label>
                <label className="field">{t('common.email')}<input className="input" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" placeholder={t('auth.emailPlaceholder')} /></label>
              </div>
              <label className="field">{t('contact.topic')}
                <select className="input" name="topic" value={form.topic} onChange={update}>
                  {['general', 'membership', 'training'].map((k) => <option key={k} value={k}>{t(`contact.topics.${k}`)}</option>)}
                </select>
              </label>
              <label className="field">{t('contact.message')}
                <textarea className="input min-h-[130px]" name="text" value={form.text} onChange={update} required placeholder={t('public.contact.messagePlaceholder')} />
              </label>
              <div><button className="btn-round" type="submit" disabled={busy}>{t('contact.send')}</button></div>
            </form>
          </div>
        </div>
      </Section>

      <Section alt>
        <SectionHead kicker={t('public.faqKicker')} title={t('public.contact.faqTitle')} />
        <FaqGrid />
      </Section>
    </>
  );
}
