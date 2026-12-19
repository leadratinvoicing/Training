import { useEffect } from 'react';
import markup from '../legacy/markup.html?raw';
import { installAdapter } from '../legacy/adapter.js';
import { startApp } from '../legacy/app.js';
import StorageBanner from '../components/StorageBanner.jsx';
import { api } from '../api.js';
import { getSession } from '../session.js';

let started = false; // guards against React StrictMode running the effect twice

/** One page, two dashboards that never mix:
 *  "/book"  → client dashboard only (progress, booking, certificates). A signed-in trainer is sent to /admin.
 *  "/admin" → trainer admin dashboard only (reached through AdminGate, which checks the session).
 *  data-view on <html> picks which sections show; the server only returns trainer data with a valid session. */
export default function BookingPage({ admin = false }) {
  document.documentElement.dataset.view = admin ? 'admin' : 'client'; // set before first paint, so the other dashboard never flashes
  useEffect(() => {
    document.title = admin ? 'Trainer admin dashboard · Leadrat Training' : 'Leadrat Training Booking';
    if (!admin) {
      const s = getSession();
      if (s) api('api_session', s.token).then((r) => { if (r && r.ok) location.replace('/admin'); }, () => {});
    }
    if (started) return;
    started = true;
    installAdapter();
    startApp();
  }, [admin]);

  return (
    <>
      <StorageBanner />
      {/* Page markup; legacy/app.js renders bookings, seats and dialogs into it. */}
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: markup }} />
    </>
  );
}
