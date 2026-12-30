/**
 * Firestore store for core.js.
 * Collections: sessions (doc id = session id), bookings (doc id = booking id),
 * certificates (doc id = certificate id), documents (training documents and links, doc id = document id),
 * staff (Leadrat team accounts with hashed passwords, doc id = staff id),
 * settings/config (academyUrl, seeded, help articles, roles).
 * loginAttempts/{hashed IP}: failed trainer sign-ins (for the lockout).
 * Every transact() also reads and writes settings/meta, so writes are serialized:
 * two bookings for the same seat can't both commit.
 */
const COLS = { sessions: 'id', bookings: 'bid', certificates: 'cid', documents: 'id', staff: 'id' };

const clean = (o) => JSON.parse(JSON.stringify(o)); // drops undefined fields, which Firestore rejects

export function createFirestoreStore(db, files = null) {
  const config = db.collection('settings').doc('config');
  const meta = db.collection('settings').doc('meta');

  async function readAll(get) {
    const D = {};
    for (const name of Object.keys(COLS)) {
      const snap = await get(db.collection(name));
      D[name] = snap.docs.map((d) => d.data());
    }
    const cfg = await get(config);
    D.settings = cfg.exists ? cfg.data() || {} : {};
    return D;
  }

  const attemptDoc = (key) => db.collection('loginAttempts').doc(key);

  return {
    files,

    attempts: {
      get: async (key) => { const s = await attemptDoc(key).get(); return s.exists ? s.data() : null; },
      set: (key, rec) => attemptDoc(key).set(clean(rec)),
      del: (key) => attemptDoc(key).delete(),
    },

    read: () => readAll((ref) => ref.get()),

    transact: (fn) =>
      db.runTransaction(async (t) => {
        await t.get(meta);
        const D = await readAll((ref) => t.get(ref));
        const before = {};
        for (const [name, key] of Object.entries(COLS)) {
          before[name] = new Map(D[name].map((x) => [String(x[key]), JSON.stringify(x)]));
        }
        const beforeCfg = JSON.stringify(D.settings);

        const result = await fn(D);

        let writes = 0;
        for (const [name, key] of Object.entries(COLS)) {
          const seen = new Set();
          for (const x of D[name]) {
            const id = String(x[key]);
            seen.add(id);
            if (before[name].get(id) !== JSON.stringify(x)) { t.set(db.collection(name).doc(id), clean(x)); writes++; }
          }
          for (const id of before[name].keys()) if (!seen.has(id)) { t.delete(db.collection(name).doc(id)); writes++; }
        }
        if (JSON.stringify(D.settings) !== beforeCfg) { t.set(config, clean(D.settings)); writes++; }
        if (writes) t.set(meta, { v: Date.now() });
        return result;
      }),
  };
}
