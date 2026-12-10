// Livello dati comune a tutti i moduli.
// Ogni modulo usa una "collezione" (es. "presenze") e documenti con un id.
// Su Firebase i dati stanno in: users/{uid}/{collezione}/{id}
// In modalità locale stanno in localStorage con la stessa struttura.

import { firebaseConfig } from "../firebase-config.js";
import { conOffline } from "./offline.js";

const FIREBASE_VERSION = "13.4.0";
const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

export async function createStore() {
  if (!firebaseConfig) return createLocalStore();
  // Se la config ha databaseURL usa Realtime Database, altrimenti Firestore.
  // Realtime Database con copia locale e coda delle modifiche per l'uso senza rete (core/offline.js)
  return firebaseConfig.databaseURL ? conOffline(await createRtdbStore(firebaseConfig)) : createFirebaseStore(firebaseConfig);
}

/* ---------- Auth comune ---------- */
function authApi(authMod, auth, setUser) {
  return {
    onAuth(cb) {
      return authMod.onAuthStateChanged(auth, (u) => {
        const user = u ? { uid: u.uid, name: u.displayName, email: u.email, photo: u.photoURL } : null;
        setUser(user);
        cb(user);
      });
    },
    async signIn() {
      await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
    },
    signOut: () => { sessionStorage.removeItem(DRIVE_KEY); return authMod.signOut(auth); },

    /** Token Google valido per Drive (o null se serve ricollegarsi). */
    driveTokenSalvato() {
      try {
        const t = JSON.parse(sessionStorage.getItem(DRIVE_KEY) || "null");
        return t && t.uid === auth.currentUser?.uid && t.scade > Date.now() ? t.token : null;
      } catch { return null; }
    },
    /** Apre il popup Google per dare all'app accesso ai SOLI file che crea su Drive. Va chiamata da un clic. */
    async collegaDrive() {
      const p = new authMod.GoogleAuthProvider();
      p.addScope(DRIVE_SCOPE);
      if (auth.currentUser?.email) p.setCustomParameters({ login_hint: auth.currentUser.email });
      const res = await authMod.reauthenticateWithPopup(auth.currentUser, p);
      const cred = authMod.GoogleAuthProvider.credentialFromResult(res);
      if (!cred?.accessToken) throw new Error("Google non ha restituito l'accesso a Drive");
      sessionStorage.setItem(DRIVE_KEY, JSON.stringify({ uid: auth.currentUser.uid, token: cred.accessToken, scade: Date.now() + 50 * 60e3 }));
      return cred.accessToken;
    },
    dimenticaDrive() { sessionStorage.removeItem(DRIVE_KEY); },
  };
}

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const DRIVE_KEY = "gshub:drive";

/* ---------- Firebase Realtime Database ---------- */
async function createRtdbStore(config) {
  const [{ initializeApp }, authMod, rt] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-auth.js`),
    import(`${CDN}/firebase-database.js`),
  ]);
  const app = initializeApp(config);
  const auth = authMod.getAuth(app);
  const db = rt.getDatabase(app);
  let user = null;
  const path = (...p) => rt.ref(db, ["users", user.uid, ...p].join("/"));
  const toList = (snap) => {
    const out = [];
    snap.forEach((c) => { out.push({ id: c.key, ...c.val() }); });
    return out;
  };

  return {
    mode: "firebase",
    get user() { return user; },
    ...authApi(authMod, auth, (u) => { user = u; }),
    async listRange(name, field, from, to) {
      const q = rt.query(path(name), rt.orderByChild(field), rt.startAt(from), rt.endAt(to));
      return toList(await rt.get(q));
    },
    async list(name) {
      return toList(await rt.get(path(name)));
    },
    async set(name, id, data) {
      await rt.set(path(name, id), { ...data, aggiornato: rt.serverTimestamp() });
    },
    /** Aggiorna solo i campi indicati, lasciando gli altri. */
    async update(name, id, data) {
      await rt.update(path(name, id), { ...data, aggiornato: rt.serverTimestamp() });
    },
    async get(name, id) {
      const snap = await rt.get(path(name, id));
      return snap.exists() ? { id, ...snap.val() } : null;
    },
    async remove(name, id) {
      await rt.remove(path(name, id));
    },
    /** Stato della connessione al database (true/false), da .info/connected. */
    onConnessione(cb) {
      return rt.onValue(rt.ref(db, ".info/connected"), (snap) => cb(snap.val() === true));
    },
  };
}

/* ---------- Firebase ---------- */
async function createFirebaseStore(config) {
  const [{ initializeApp }, authMod, fs] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-auth.js`),
    import(`${CDN}/firebase-firestore.js`),
  ]);
  const app = initializeApp(config);
  const auth = authMod.getAuth(app);
  const db = fs.initializeFirestore(app, {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
  });
  let user = null;

  const col = (name) => fs.collection(db, "users", user.uid, name);

  return {
    mode: "firebase",
    get user() { return user; },
    onAuth(cb) {
      return authMod.onAuthStateChanged(auth, (u) => {
        user = u ? { uid: u.uid, name: u.displayName, email: u.email, photo: u.photoURL } : null;
        cb(user);
      });
    },
    async signIn() {
      const provider = new authMod.GoogleAuthProvider();
      await authMod.signInWithPopup(auth, provider);
    },
    signOut: () => authMod.signOut(auth),

    /** Documenti con campo `field` tra from e to (inclusi). */
    async listRange(name, field, from, to) {
      const q = fs.query(col(name), fs.where(field, ">=", from), fs.where(field, "<=", to));
      const snap = await fs.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async list(name) {
      const snap = await fs.getDocs(col(name));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async set(name, id, data) {
      await fs.setDoc(fs.doc(col(name), id), { ...data, aggiornato: fs.serverTimestamp() });
    },
    async update(name, id, data) {
      await fs.setDoc(fs.doc(col(name), id), { ...data, aggiornato: fs.serverTimestamp() }, { merge: true });
    },
    async get(name, id) {
      const d = await fs.getDoc(fs.doc(col(name), id));
      return d.exists() ? { id, ...d.data() } : null;
    },
    async remove(name, id) {
      await fs.deleteDoc(fs.doc(col(name), id));
    },
  };
}

/* ---------- Locale (localStorage) ---------- */
function createLocalStore() {
  const KEY = "gestionale:local";
  const read = () => JSON.parse(localStorage.getItem(KEY) || "{}");
  const write = (d) => localStorage.setItem(KEY, JSON.stringify(d));
  const user = { uid: "locale", name: "Utente locale", email: "", photo: "" };

  return {
    mode: "local",
    user,
    onAuth(cb) { setTimeout(() => cb(user), 0); return () => {}; },
    async signIn() {},
    async signOut() {},
    async listRange(name, field, from, to) {
      return (await this.list(name)).filter((d) => d[field] >= from && d[field] <= to);
    },
    async list(name) {
      const c = read()[name] || {};
      return Object.entries(c).map(([id, v]) => ({ id, ...v }));
    },
    async set(name, id, data) {
      const all = read();
      all[name] = all[name] || {};
      all[name][id] = { ...data, aggiornato: new Date().toISOString() };
      write(all);
    },
    async update(name, id, data) {
      const all = read();
      all[name] = all[name] || {};
      all[name][id] = { ...(all[name][id] || {}), ...data, aggiornato: new Date().toISOString() };
      write(all);
    },
    async get(name, id) {
      const v = (read()[name] || {})[id];
      return v ? { id, ...v } : null;
    },
    async remove(name, id) {
      const all = read();
      if (all[name]) delete all[name][id];
      write(all);
    },
  };
}
