// Live list of password rules under the password field. Each rule gets a tick when it is met.
import { useTranslation } from 'react-i18next';
import { PASSWORD_RULES } from '../lib/passwordRules.js';

export default function PasswordChecklist({ password }) {
  const { t } = useTranslation();
  const passed = PASSWORD_RULES.filter((rule) => rule.test(password)).length;

  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      {/* Strength bar: one segment per rule that is met */}
      <div className="grid grid-cols-4 gap-1" aria-hidden="true">
        {PASSWORD_RULES.map((rule, i) => (
          <i key={rule.key} className={`h-1 rounded-full ${i < passed ? 'bg-pitch-500' : 'bg-line'}`} />
        ))}
      </div>

      <ul className="grid gap-1 text-xs sm:grid-cols-2">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <li key={rule.key} className={`flex items-center gap-1.5 ${ok ? 'text-emerald-700' : 'text-gray-500'}`}>
              {ok ? (
                <svg viewBox="0 0 20 20" className="h-4 w-4 flex-none" aria-hidden="true">
                  <circle cx="10" cy="10" r="9" fill="currentColor" />
                  <path d="M6 10.5l2.5 2.5L14 7.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" className="h-4 w-4 flex-none" aria-hidden="true">
                  <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              )}
              <span>{t(`auth.rules.${rule.key}`)}</span>
              <span className="sr-only">{ok ? t('auth.ruleMet') : t('auth.ruleNotMet')}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
