// Livello dati comune a tutti i moduli.
// Ogni modulo usa una "collezione" (es. "presenze") e documenti con un id.
// Su Firebase i dati stanno in: users/{uid}/{collezione}/{id}
// In modalità locale stanno in localStorage con la stessa struttura.

import { firebaseConfig } from "../firebase-config.js";
import { conOffline } from "./offline.js";
import { conMemoria } from "./memoria.js";

const FIREBASE_VERSION = "13.4.0";
const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

export async function createStore() {
  if (!firebaseConfig) return conMemoria(createLocalStore());
  if (!firebaseConfig.databaseURL) throw new Error("manca databaseURL (Realtime Database) nella configurazione");
  // Realtime Database con copia locale e coda delle modifiche per l'uso senza rete (core/offline.js)
  // e memoria breve delle letture, per non rileggere la stessa collezione più volte di fila (core/memoria.js)
  return conMemoria(conOffline(await createRtdbStore(firebaseConfig)));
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
    signOut: () => { dimentica(true); return authMod.signOut(auth); },

    /* --- Google Drive (dal 1.32.0: resta collegato) ---
       Google dà un accesso che dura un'ora e, senza un server, non si può rinnovare in background.
       Allora: l'accesso si conserva su questo dispositivo (localStorage) finché vale, e quando scade
       si rinnova al primo clic che usa Drive con un popup "silenzioso" (prompt=none): se il permesso
       c'è già, Google risponde subito e la finestra si chiude da sola, senza scelte da fare.
       "Collegato" = l'utente ha collegato Drive e non l'ha scollegato, anche se l'accesso è da rinnovare. */

    /** Token Google valido per Drive (o null se va rinnovato). */
    driveTokenSalvato() { return leggiDrive()?.token || null; },
    /** Ora (ms) in cui scade l'accesso attuale, o null. */
    driveScade() { return leggiDrive()?.scade || null; },
    /** true se Drive è collegato (l'accesso si rinnova da solo al primo uso). */
    driveCollegato() { return localStorage.getItem(VOLUTO) === auth.currentUser?.uid; },
    /** true mentre un rinnovo è in corso. */
    driveInRinnovo() { return !!rinnovo; },
    /** Apre il popup Google per l'accesso ai SOLI file creati dall'app su Drive. Va chiamata da un clic.
     *  Se Drive era già collegato il popup è silenzioso e si chiude da solo. */
    collegaDrive() {
      if (!rinnovo) rinnovo = chiedi().finally(() => { rinnovo = null; });
      return rinnovo;
    },
    /** Da chiamare SUBITO all'inizio di un clic che poi userà Drive (prima di ogni await):
     *  se l'accesso manca o scade entro 10 minuti, lo rinnova finché il clic vale per aprire il popup. */
    preparaDrive() {
      if (localStorage.getItem(VOLUTO) !== auth.currentUser?.uid || rinnovo) return;
      const t = leggiDrive();
      if (!t || t.scade - Date.now() < 10 * 60e3) {
        rinnovo = chiedi().finally(() => { rinnovo = null; });
        rinnovo.catch((e) => console.warn("Rinnovo Drive", e));
      }
    },
    /** Token valido, aspettando il rinnovo se è in corso (null se non c'è). */
    async attendiDrive() {
      if (rinnovo) { try { await rinnovo; } catch {} }
      return leggiDrive()?.token || null;
    },
    /** Dimentica l'accesso (es. token scaduto): al prossimo uso si rinnova. */
    dimenticaDrive: () => dimentica(false),
    /** Scollega Drive: Google revoca il permesso dato all'app e il dispositivo lo dimentica.
     *  I file su Drive restano dove sono; l'accesso a GS Hub non cambia. */
    async scollegaDrive() {
      const t = leggiDrive()?.token;
      dimentica(true);
      if (t) await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "token=" + encodeURIComponent(t),
      }).catch(() => {});
    },
  };

  async function chiedi() {
    const silenzioso = localStorage.getItem(VOLUTO) === auth.currentUser?.uid && !sessionStorage.getItem(INTERATTIVO);
    const p = new authMod.GoogleAuthProvider();
    p.addScope(DRIVE_SCOPE);
    const par = {};
    if (auth.currentUser?.email) par.login_hint = auth.currentUser.email;
    if (silenzioso) par.prompt = "none";
    p.setCustomParameters(par);
    let res;
    try { res = await authMod.reauthenticateWithPopup(auth.currentUser, p); }
    catch (e) {
      // Rinnovo silenzioso non riuscito (permesso tolto, popup bloccato o chiuso):
      // la prossima volta si apre la finestra normale di Google
      if (silenzioso) {
        sessionStorage.setItem(INTERATTIVO, "1");
        throw new Error("Serve confermare l'accesso a Drive: premi di nuovo il pulsante.");
      }
      throw e;
    }
    const cred = authMod.GoogleAuthProvider.credentialFromResult(res);
    if (!cred?.accessToken) throw new Error("Google non ha restituito l'accesso a Drive");
    // Google fa scegliere i permessi con delle caselle: se quella di Drive non è spuntata
    // il token non serve a niente. Lo si controlla subito, invece di scoprirlo al primo caricamento.
    const prova = await fetch("https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id)", { headers: { Authorization: `Bearer ${cred.accessToken}` } }).catch(() => null);
    if (prova?.status === 403) {
      sessionStorage.setItem(INTERATTIVO, "1");
      throw new Error("Permesso per Google Drive non dato: premi di nuovo e, nella finestra di Google, spunta la casella di Google Drive.");
    }
    sessionStorage.removeItem(INTERATTIVO);
    localStorage.setItem(VOLUTO, auth.currentUser.uid);
    localStorage.setItem(DRIVE_KEY, JSON.stringify({ uid: auth.currentUser.uid, token: cred.accessToken, scade: Date.now() + 55 * 60e3 }));
    window.dispatchEvent(new Event("gs:drive"));
    return cred.accessToken;
  }
  function leggiDrive() {
    try {
      const t = JSON.parse(localStorage.getItem(DRIVE_KEY) || "null");
      return t && t.uid === auth.currentUser?.uid && t.scade > Date.now() + 60e3 ? t : null;
    } catch { return null; }
  }
  function dimentica(tutto) {
    const prima = localStorage.getItem(DRIVE_KEY) || (tutto && localStorage.getItem(VOLUTO));
    localStorage.removeItem(DRIVE_KEY);
    sessionStorage.removeItem(DRIVE_KEY);   // dove stava fino alla 1.31
    if (tutto) { localStorage.removeItem(VOLUTO); sessionStorage.removeItem(INTERATTIVO); }
    if (prima) window.dispatchEvent(new Event("gs:drive"));
  }
}

let rinnovo = null;   // promessa del rinnovo in corso (uno solo alla volta)
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const DRIVE_KEY = "gshub:drive";
const VOLUTO = "gshub:drive-collegato";     // uid di chi ha collegato Drive (tolto da Scollega ed Esci)
const INTERATTIVO = "gshub:drive-conferma"; // il rinnovo silenzioso non è riuscito: serve la finestra normale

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
