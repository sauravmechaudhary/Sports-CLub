// Contact page: club info + message form (messages show up in Admin > Messages).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { errorText } from '../lib/errors.js';
import Alert from '../components/Alert.jsx';

// Change the club's real details here.
const CLUB = { street: 'Kenttätie 4', city: '00510 Helsinki', email: 'info@sportsclub.fi', phone: '+358 40 123 4567' };

export default function Contact() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const empty = { name: user?.name || '', email: user?.email || '', topic: 'general', text: '' };
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function send(e) {
    e.preventDefault();
    setError('');
    try {
      await api('/messages', { method: 'POST', body: form });
      setMessage(t('contact.sent'));
      setForm(empty);
    } catch (err) { setError(errorText(t, err)); }
  }

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="h1">{t('contact.title')}</h1>
        <p className="text-gray-500">{t('contact.lead')}</p>
      </div>
      <Alert type="error">{error}</Alert>
      <Alert>{message}</Alert>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <section className="card">
          <div><span className="label">{t('contact.address')}</span><p>{CLUB.street}<br />{CLUB.city}</p></div>
          <div><span className="label">{t('common.email')}</span><p><a className="font-semibold text-pitch-600 underline" href={`mailto:${CLUB.email}`}>{CLUB.email}</a></p></div>
          <div><span className="label">{t('contact.phone')}</span><p><a className="font-semibold text-pitch-600 underline" href={`tel:${CLUB.phone.replace(/\s/g, '')}`}>{CLUB.phone}</a></p></div>
          <div><span className="label">{t('contact.hours')}</span><p>{t('contact.hoursValue')}</p></div>
        </section>
        <section className="card">
          <form onSubmit={send} className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field">{t('common.name')}<input className="input" name="name" value={form.name} onChange={update} required /></label>
              <label className="field">{t('common.email')}<input className="input" name="email" type="email" value={form.email} onChange={update} required /></label>
            </div>
            <label className="field">{t('contact.topic')}
              <select className="input" name="topic" value={form.topic} onChange={update}>
                {['general', 'membership', 'training'].map((k) => <option key={k} value={k}>{t(`contact.topics.${k}`)}</option>)}
              </select>
            </label>
            <label className="field">{t('contact.message')}<textarea className="input min-h-[120px]" name="text" value={form.text} onChange={update} required /></label>
            <div><button className="btn" type="submit">{t('contact.send')}</button></div>
          </form>
        </section>
      </div>
    </>
  );
}
