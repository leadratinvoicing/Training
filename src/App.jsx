import BookingPage from './pages/BookingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import AdminGate from './pages/AdminGate.jsx';
import NotFound from './pages/NotFound.jsx';
import { lazy, Suspense } from 'react';
import { getClient } from './client.js';

// Loaded only when needed: it carries the phone-number rules for every country.
const ClientStartPage = lazy(() => import('./pages/ClientStartPage.jsx'));
const TeamSignupPage = lazy(() => import('./pages/TeamSignupPage.jsx'));

/** Tiny router:
 *  "/" and "/admin/login": trainer sign-in first (a valid saved session goes straight to /admin)
 *  "/team/signup": Leadrat team members create an account (approved by an admin)
 *  "/book/start": client enters subdomain, email and mobile number (required before "/book")
 *  "/book": the client booking app
 *  "/admin": trainer admin (needs a valid session)
 *  anything else: 404 */
export default function App() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (new URLSearchParams(location.search).has('admin') && path !== '/admin') {
    location.replace('/admin');
    return null;
  }
  if (path === '/' || path === '/index.html' || path === '/admin/login') return <LoginPage />;
  if (path === '/team/signup') return <Suspense fallback={null}><TeamSignupPage /></Suspense>;
  if (path === '/book/start') return <Suspense fallback={null}><ClientStartPage /></Suspense>;
  if (path === '/book') {
    // Clients enter their subdomain, email and mobile number first.
    if (!getClient()) { location.replace('/book/start'); return null; }
    return <BookingPage />;
  }
  if (path === '/admin') return <AdminGate />;
  return <NotFound />;
}
