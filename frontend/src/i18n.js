// Translations: all text lives in src/locales/en.json and src/locales/fi.json
// In a component:  const { t } = useTranslation();  then  t('nav.home')
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import fi from './locales/fi.json';

let saved = 'en';
try { saved = localStorage.getItem('lang') || 'en'; } catch { /* ignore */ }

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fi: { translation: fi } },
  lng: saved,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
});

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
  try { localStorage.setItem('lang', lng); } catch { /* ignore */ }
});

export default i18n;
