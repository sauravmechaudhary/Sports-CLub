// All pages and who can see them.
//   Public (anyone):        /  (Home)   /about   /contact   /login
//   Logged in:              /dashboard  /calendar  /account
//   Admin only:             /admin
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import PublicLayout from './components/public/PublicLayout.jsx';
import Landing from './pages/Landing.jsx';
import About from './pages/About.jsx';
import Contact from './pages/Contact.jsx';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Calendar from './pages/Calendar.jsx';
import Account from './pages/Account.jsx';
import Admin from './pages/Admin.jsx';

// Frame for logged-in pages: dark top menu + page
function MemberLayout() {
  return (
    <>
      <Navbar />
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-16 pt-8">
        <Outlet />
      </main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public website */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
      </Route>
      <Route path="/login" element={<Login />} />

      {/* Members, instructors and admin */}
      <Route element={<ProtectedRoute><MemberLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<Home />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/account" element={<Account />} />
        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Admin /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
