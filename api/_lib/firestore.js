/**
 * Firestore store for core.js.
 * Collections: sessions (doc id = session id), bookings (doc id = booking id),
 * certificates (doc id = certificate id), documents (training documents and links, doc id = document id),
 * staff (Leadrat team accounts with hashed passwords, doc id = staff id),
 * settings/config (academyUrl, seeded, help articles, roles).
 * loginAttempts/{hashed IP}: failed trainer sign-ins (for the lockout).
 * Every transact() also reads and writes settings/meta, so writes are serialized:
 * two bookings for the same seat can't both commit.
 *
 * Read budget: settings/meta holds a version that changes on every write. Each server instance keeps
 * the last data it saw, tagged with that version. A read (or a transaction) first reads only the meta
 * doc; if the version is unchanged, the kept copy is still exact and nothing else is read. So a
 * dashboard refresh costs 1 document read instead of one per session, booking, certificate, etc.
 * In a transaction the meta doc is read (and locked) first, so a concurrent write always changes the
 * version or waits: the kept copy can't be stale when it is used.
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

  let cache = null; // { v, D }: the last data this instance saw, and the meta version it belongs to
  const verOf = (snap) => (snap.exists ? String((snap.data() || {}).v ?? '') : '');
  const newVer = () => Date.now() + '-' + Math.random().toString(36).slice(2, 10);

  return {
    files,

    attempts: {
      get: async (key) => { const s = await attemptDoc(key).get(); return s.exists ? s.data() : null; },
      set: (key, rec) => attemptDoc(key).set(clean(rec)),
      del: (key) => attemptDoc(key).delete(),
    },

    async read() {
      const v = verOf(await meta.get());
      if (cache && cache.v === v) return structuredClone(cache.D);
      const D = await readAll((ref) => ref.get());
      // Keep it only if nothing was written while the collections were being read.
      if (verOf(await meta.get()) === v) cache = { v, D: structuredClone(D) };
      return D;
    },

    async transact(fn) {
      let done = null;
      await db.runTransaction(async (t) => {
        const v = verOf(await t.get(meta));
        const D = cache && cache.v === v ? structuredClone(cache.D) : await readAll((ref) => t.get(ref));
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
        const nv = writes ? newVer() : v;
        if (writes) t.set(meta, { v: nv });
        done = { result, v: nv, D: clean(D) }; // the last attempt wins if Firestore retries
      });
      cache = { v: done.v, D: done.D };
      return done.result;
    },
  };
}
