import { useEffect, useState } from 'react';
import { STORAGE_EVENT } from '../api.js';

export default function StorageBanner() {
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
