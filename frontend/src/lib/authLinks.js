// Where the "Log in" and "Join the club" buttons go: the login pop-up of the Dashboard
// (the Dashboard/ folder, a separate app). After logging in, people land in the Dashboard.
// In a component:  const authLink = useAuthLink();   then  <Link to={authLink('login')}>  or  authLink('signup')
// If the login page moves to another address, change it only here.
//
// Locally, run the Dashboard too:  cd Dashboard && npm run dev   (it uses port 5174)
// Anywhere else, set VITE_DASHBOARD_URL in frontend/.env, e.g. https://dashboard.example.com
import { useTranslation } from 'react-i18next';

export const DASHBOARD_URL = (import.meta.env.VITE_DASHBOARD_URL || 'http://localhost:5174').replace(/\/+$/, '');

export function useAuthLink() {
  const { i18n } = useTranslation();
  // ?lang= opens the Dashboard in the language the visitor is reading.
  return (tab) => `${DASHBOARD_URL}/${tab === 'signup' ? 'signup' : 'login'}?lang=${i18n.language === 'fi' ? 'fi' : 'en'}`;
}
