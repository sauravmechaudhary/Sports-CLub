import { useTranslation } from 'react-i18next';

const styles = {
  pending: 'bg-signal-100 text-signal-600',
  verified: 'bg-signal-100 text-signal-600',
  approved: 'bg-pitch-100 text-pitch-700',
  rejected: 'bg-red-100 text-red-700',
  active: 'bg-pitch-100 text-pitch-700',
  out: 'bg-gray-200 text-gray-600',
};

export default function StatusPill({ status }) {
  const { t } = useTranslation();
  return <span className={`pill ${styles[status] || 'bg-gray-200'}`}>{t(`status.${status}`)}</span>;
}
