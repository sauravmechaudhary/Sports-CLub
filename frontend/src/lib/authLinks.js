// "Log in" and "Join the club" open the login pop-up over the page you are on: the address
// gets ?auth=login or ?auth=signup, and components/public/LoginPopup.jsx shows the
// Dashboard's login box (the Dashboard/ folder, a separate app) in it.
// After logging in, people land in the Dashboard.
// In a component:  const authLink = useAuthLink();   then  <Link to={authLink('login')}>  or  authLink('signup')
// If the Dashboard moves to another address, change it only here.
//
// Locally, run the Dashboard too:  cd Dashboard && npm run dev   (it uses port 5174)
// Anywhere else, set VITE_DASHBOARD_URL in frontend/.env, e.g. https://dashboard.example.com
import { useLocation } from 'react-router-dom';

export const DASHBOARD_URL = (import.meta.env.VITE_DASHBOARD_URL || 'http://localhost:5174').replace(/\/+$/, '');

// Returns a function: authLink('login') or authLink('signup') -> this same page, with the pop-up open
export function useAuthLink() {
  const location = useLocation();
  return (tab) => {
    const params = new URLSearchParams(location.search);
    params.set('auth', tab === 'signup' ? 'signup' : 'login');
    return { pathname: location.pathname, search: `?${params}` };
  };
}

// The Dashboard page shown in the pop-up. ?lang= opens it in the language the visitor is reading.
export function dashboardAuthUrl(tab, language) {
  return `${DASHBOARD_URL}/${tab === 'signup' ? 'signup' : 'login'}?lang=${language === 'fi' ? 'fi' : 'en'}`;
}
