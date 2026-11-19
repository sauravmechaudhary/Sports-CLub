// Where the "Log in" and "Join the club" buttons go.
// In a component:  const authLink = useAuthLink();   then  <Link to={authLink('login')}>  or  authLink('signup')
// If the login page moves to another address, change it only here.
export function useAuthLink() {
  return (tab) => (tab === 'signup' ? '/login?tab=signup' : '/login');
}
