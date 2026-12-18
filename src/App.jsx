import { useEffect, useState } from 'react';
import markup from './legacy/markup.html?raw';
import { installAdapter } from './legacy/adapter.js';
import { startApp } from './legacy/app.js';
import { STORAGE_EVENT } from './api.js';

let started = false; // guards against React StrictMode running the effect twice

function StorageBanner() {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const on = () => setMissing(true);
    window.addEventListener(STORAGE_EVENT, on);
    return () => window.removeEventListener(STORAGE_EVENT, on);
  }, []);
  if (!missing) return null;
  return (
    <div className="backend-banner" role="alert">
      Storage not connected. Add the Firebase service account to this project in Vercel (FIREBASE_SERVICE_ACCOUNT), then redeploy.
    </div>
  );
}

export default function App() {
  useEffect(() => {
    if (started) return;
    started = true;
    installAdapter();
    startApp();
  }, []);

  return (
    <>
      <StorageBanner />
      {/* Page markup; legacy/app.js renders bookings, seats and dialogs into it. */}
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: markup }} />
    </>
  );
}
