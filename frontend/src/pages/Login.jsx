// /login: opens the login pop-up over the Home page. /login?tab=signup opens it on "Create account".
// The pop-up is components/public/LoginPopup.jsx.
import { Navigate, useSearchParams } from 'react-router-dom';

export default function Login() {
  const [params] = useSearchParams();
  const tab = params.get('tab') === 'signup' ? 'signup' : 'login';
  return <Navigate to={`/?auth=${tab}`} replace />;
}
