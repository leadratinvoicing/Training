import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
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

/** Training document files in Firebase Storage. Uploads arrive in chunks (separate objects),
 *  which finish() joins into one file. Downloads use short-lived signed links. */
function createFileStore(bucket) {
  const part = (id, n) => `training-docs/_uploads/${id}/${n}`;
  return {
    saveChunk: (id, n, buf) => bucket.file(part(id, n)).save(buf, { resumable: false, contentType: 'application/octet-stream' }),
    async finish(id, parts, { name, type }) {
      const srcs = Array.from({ length: parts }, (_, i) => bucket.file(part(id, i)));
      const path = `training-docs/${id}/${name}`, dest = bucket.file(path);
      await bucket.combine(srcs, dest);
      await dest.setMetadata({ contentType: type, contentDisposition: `inline; filename="${name}"` });
      await Promise.all(srcs.map((f) => f.delete({ ignoreNotFound: true })));
      const [meta] = await dest.getMetadata();
      return { path, size: +meta.size || 0 };
    },
    url: async (path) => (await bucket.file(path).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 15 * 60 * 1000 }))[0],
    remove: (path) => bucket.file(path).delete({ ignoreNotFound: true }),
  };
}

/** Returns the server logic bound to Firestore, or throws "Storage not connected". */
export function getCore() {
  if (core) return core;
  const c = credentials();
  if (!c) throw new Error('Storage not connected');
  const app = getApps()[0] || initializeApp({ credential: cert(c), projectId: c.projectId });
  // Bucket for training documents: FIREBASE_STORAGE_BUCKET, else the project's default bucket.
  const bucket = getStorage(app).bucket(process.env.FIREBASE_STORAGE_BUCKET || c.projectId + '.firebasestorage.app');
  core = createCore(createFirestoreStore(getFirestore(app), createFileStore(bucket)));
  return core;
}
