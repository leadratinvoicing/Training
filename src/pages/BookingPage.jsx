import { useEffect } from 'react';
import markup from '../legacy/markup.html?raw';
import { installAdapter } from '../legacy/adapter.js';
import { startApp } from '../legacy/app.js';
import StorageBanner from '../components/StorageBanner.jsx';

let started = false; // guards against React StrictMode running the effect twice

/** The booking app ("/") and, with a valid trainer session, the trainer admin ("/admin"). */
export default function BookingPage({ admin = false }) {
  useEffect(() => {
    document.title = admin ? 'Trainer admin · Leadrat Training' : 'Leadrat Training Booking';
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
