import { useEffect } from 'react';
import markup from './legacy/markup.html?raw';
import { installAdapter } from './legacy/adapter.js';
import { startApp } from './legacy/app.js';
import { API_URL } from './config.js';

let started = false; // guards against React StrictMode running the effect twice

export default function App() {
  useEffect(() => {
    if (started) return;
    started = true;
    installAdapter();
    startApp();
  }, []);

  return (
    <>
      {!API_URL && (
        <div className="backend-banner" role="alert">
          Backend not connected yet. Set VITE_API_URL to the Apps Script Web app URL.
        </div>
      )}
      {/* The page markup is kept exactly as in apps-script/Index.html; legacy/app.js renders into it. */}
      <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: markup }} />
    </>
  );
}
