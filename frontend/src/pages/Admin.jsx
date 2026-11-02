// Admin page: tabs. Each tab is its own file in src/components/admin/.
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api.js';
import { errorText } from '../lib/errors.js';
import Alert from '../components/Alert.jsx';
import StatCards from '../components/StatCards.jsx';
import MembersTab from '../components/admin/MembersTab.jsx';
import InstructorsTab from '../components/admin/InstructorsTab.jsx';
import LevelUpsTab from '../components/admin/LevelUpsTab.jsx';
import SessionsTab from '../components/admin/SessionsTab.jsx';
import StatsTab from '../components/admin/StatsTab.jsx';
import MessagesTab from '../components/admin/MessagesTab.jsx';

const TABS = { members: MembersTab, instructors: InstructorsTab, levelups: LevelUpsTab, sessions: SessionsTab, stats: StatsTab, messages: MessagesTab };

export default function Admin() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('members');
  const [stats, setStats] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadStats = useCallback(() => api('/admin/stats').then(setStats).catch(() => {}), []);
  useEffect(() => { loadStats(); }, [loadStats]);

  // Tabs call these to show a message and refresh the numbers.
  const feedback = {
    ok: (m) => { setError(''); setMessage(m); loadStats(); },
    fail: (err) => { setMessage(''); setError(errorText(t, err)); },
  };

  const Current = TABS[tab];

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="h1">{t('admin.title')}</h1>
        <p className="text-gray-500">{t('admin.lead')}</p>
      </div>
      <Alert type="error">{error}</Alert>
      <Alert>{message}</Alert>
      {stats && <StatCards stats={stats} />}

      <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist">
        {Object.keys(TABS).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => { setTab(key); setMessage(''); setError(''); }}
            className={`-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-[3px] px-4 py-2.5 font-semibold ${tab === key ? 'border-pitch-600 text-ink' : 'border-transparent text-gray-500'}`}
          >
            {t(`admin.tabs.${key}`)}
            {key === 'levelups' && stats?.pendingLevelUps > 0 && <span className="pill bg-signal-100 text-signal-600">{stats.pendingLevelUps}</span>}
          </button>
        ))}
      </div>

      <Current feedback={feedback} />
    </>
  );
}
