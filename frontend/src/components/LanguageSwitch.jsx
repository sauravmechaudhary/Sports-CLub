import { useTranslation } from 'react-i18next';

export default function LanguageSwitch({ dark = false }) {
  const { i18n } = useTranslation();
  return (
    <div className={`flex overflow-hidden rounded-md border ${dark ? 'border-white/40' : 'border-line'}`} role="group" aria-label="Language">
      {['en', 'fi'].map((lng) => (
        <button
          key={lng}
          type="button"
          onClick={() => i18n.changeLanguage(lng)}
          aria-pressed={i18n.language === lng}
          className={`px-2.5 py-1 text-xs font-semibold ${i18n.language === lng ? 'bg-pitch-500 text-ink' : 'opacity-70 hover:opacity-100'}`}
        >
          {lng.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
