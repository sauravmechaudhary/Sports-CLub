// All pages and who can see them.
//   Public (anyone):  /  (Home)   /about   /contact   /gallery   /login
//   Dashboard:        /dashboard redirects to the real Dashboard app
import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { DASHBOARD_URL } from './lib/authLinks.js';
import PublicLayout from './components/public/PublicLayout.jsx';
import Landing from './pages/Landing.jsx';
import About from './pages/About.jsx';
import Contact from './pages/Contact.jsx';
import Gallery from './pages/Gallery.jsx';
import GalleryBridgePage from './pages/GalleryBridgePage.jsx';
import Login from './pages/Login.jsx';
function DashboardRedirect() {
  useEffect(() => {
    window.location.replace(DASHBOARD_URL);
  }, []);

  return null;
}

export default function App() {
  return (
    <Routes>
      {/* Public website */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/gallery" element={<Gallery />} />
      </Route>
      <Route path="/login" element={<Login />} />

      {/* Browser-local Gallery demonstration bridge */}
      <Route path="/gallery-bridge" element={<GalleryBridgePage />} />

      {/* Compatibility redirect to the real Dashboard */}
      <Route path="/dashboard" element={<DashboardRedirect />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}