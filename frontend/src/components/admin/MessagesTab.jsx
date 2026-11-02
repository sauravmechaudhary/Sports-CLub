// Admin > Messages: what people sent from the Contact page.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api.js';
import { formatDate, iso } from '../../lib/dates.js';

export default function MessagesTab({ feedback }) {
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    api('/admin/messages').then(setMessages).catch(feedback.fail);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="card">
      <h2 className="h2">{t('admin.tabs.messages')}</h2>
      {messages.length === 0 && <p className="text-gray-500">{t('admin.noMessages')}</p>}
      {messages.map((m) => (
        <div key={m.id} className="flex flex-col gap-1.5 rounded-lg border border-line bg-field p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b>{m.name}</b>
            <span className="pill bg-gray-200 text-gray-600">{t(`contact.topics.${m.topic}`, { defaultValue: m.topic })}</span>
          </div>
          <span className="text-sm text-gray-500">{m.email} · {formatDate(iso(new Date(m.createdAt)), i18n.language)}</span>
          <p className="whitespace-pre-wrap">{m.text}</p>
        </div>
      ))}
    </section>
  );
}
