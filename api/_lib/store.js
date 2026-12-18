import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createCore } from './core.js';
import { createFirestoreStore } from './firestore.js';

let core = null;

function credentials() {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (json) {
    const sa = JSON.parse(json);
    if (sa.private_key) sa.private_key = sa.private_key.replace(/\\n/g, '\n');
    return { projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key };
  }
  const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: key } = process.env;
  if (projectId && clientEmail && key) return { projectId, clientEmail, privateKey: key.replace(/\\n/g, '\n') };
  return null;
}

/** Returns the server logic bound to Firestore, or throws "Storage not connected". */
export function getCore() {
  if (core) return core;
  const c = credentials();
  if (!c) throw new Error('Storage not connected');
  const app = getApps()[0] || initializeApp({ credential: cert(c), projectId: c.projectId });
  core = createCore(createFirestoreStore(getFirestore(app)));
  return core;
}
