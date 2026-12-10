// Modalità offline (dal 1.19.0).
// Avvolge lo store remoto (Realtime Database) con:
//  - una copia locale dei dati in IndexedDB, per utente e per collezione: si legge da lì quando non c'è rete;
//  - una coda delle modifiche (set/update/remove) fatte senza rete, salvata anch'essa in IndexedDB,
//    che si invia in ordine appena la connessione torna (vince l'ultima scrittura).
// Lo stato (sincronizzato / sincronizzazione / offline + numero di modifiche in attesa) lo mostra core/stato-sync.js.
//
// La copia locale = dati del server + modifiche in coda applicate sopra.

const DB_NOME = "gshub-offline";
const ATTESA_LETTURA = 7000;   // ms: oltre, si usa la copia locale
const ATTESA_SCRITTURA = 9000; // ms: oltre, la modifica va in coda
// Collezioni senza copia locale: gli allegati sono file interi (base64), pesanti da tenere sul dispositivo
// e da riscrivere a ogni modifica; si leggono solo con la rete (le modifiche senza rete vanno comunque in coda).
const SENZA_COPIA = new Set(["allegati"]);

/* ---------- IndexedDB minimo (chiave → valore) ---------- */
let dbPromise = null;
function apriDb() {
  if (!dbPromise) dbPromise = new Promise((ok, ko) => {
    const r = indexedDB.open(DB_NOME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return dbPromise;
}
async function idbGet(k) {
  const db = await apriDb();
  return new Promise((ok, ko) => { const r = db.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
}
async function idbDel(k) {
  const db = await apriDb();
  return new Promise((ok, ko) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").delete(k); t.oncomplete = () => ok(); t.onerror = () => ko(t.error); });
}
async function idbSet(k, v) {
  const db = await apriDb();
  return new Promise((ok, ko) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => ok(); t.onerror = () => ko(t.error); });
}

/* ---------- utilità ---------- */
const clona = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
const senzaNull = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== null && v !== undefined));
function conTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, ko) => { t = setTimeout(() => ko(Object.assign(new Error("timeout"), { rete: true })), ms); })])
    .finally(() => clearTimeout(t));
}
// Errore di permessi o dati non validi: inutile riprovare
const definitivo = (e) => /permission|PERMISSION_DENIED|invalid|INVALID/i.test(String(e?.code || "") + " " + String(e?.message || ""));

/** Applica una modifica a una mappa {id: dati} (copia locale). */
function applica(mappa, op) {
  if (op.tipo === "remove") { delete mappa[op.id]; return; }
  if (op.tipo === "set") { mappa[op.id] = { ...senzaNull(op.dati), aggiornato: op.ts }; return; }
  const doc = { ...(mappa[op.id] || {}) };
  for (const [k, v] of Object.entries(op.dati)) {
    if (k.includes("/")) {             // aggiornamento annidato "a/b": raro, gestito per completezza
      const parti = k.split("/"); let o = doc;
      parti.slice(0, -1).forEach((p) => { o = o[p] = { ...(o[p] || {}) }; });
      if (v === null) delete o[parti.at(-1)]; else o[parti.at(-1)] = v;
    } else if (v === null || v === undefined) delete doc[k];
    else doc[k] = v;
  }
  doc.aggiornato = op.ts;
  mappa[op.id] = doc;
}

/**
 * @param remoto store con list/listRange/get/set/update/remove (+ eventuale onConnessione(cb))
 * Restituisce lo stesso store, con letture e scritture che funzionano anche senza rete.
 */
export function conOffline(remoto) {
  const bus = new EventTarget();
  let coda = [];          // modifiche in attesa dell'utente corrente
  let uid = null;
  let pronta = Promise.resolve();
  let connesso = null;   // null = non ancora noto; poi true/false da .info/connected (se lo store lo offre)
  let inInvio = false;
  let ultima = Number(localStorage.getItem("gs:sync-ultima")) || null;
  let errore = null;
  let riprova = null, pausa = 15000;   // nuovo tentativo dopo un errore di rete (15 s, poi fino a 2 min)

  const chiave = (...p) => [uid, ...p].join("|");
  const online = () => navigator.onLine && connesso !== false;

  function stato() {
    const s = !online() ? "offline" : (inInvio || coda.length) ? "sincronizzazione" : "sincronizzato";
    return { stato: s, attesa: coda.length, coda: coda.map((o) => ({ ...o })), ultima, errore };
  }
  function segnaSincronizzato() {
    const prima = ultima;
    ultima = Date.now();
    localStorage.setItem("gs:sync-ultima", String(ultima));
    if (!prima || ultima - prima > 30000) avvisa();   // non ridisegna a ogni lettura
  }
  const avvisa = () => bus.dispatchEvent(new CustomEvent("stato", { detail: stato() }));

  /* --- copia locale --- */
  const leggiColl = async (name) => (await idbGet(chiave("coll", name))) || {};
  const scriviColl = (name, mappa) => idbSet(chiave("coll", name), mappa);
  const salvaCoda = () => idbSet(chiave("coda"), coda);
  const conCoda = (name, mappa) => { coda.filter((o) => o.name === name).forEach((o) => applica(mappa, o)); return mappa; };
  const lista = (mappa) => Object.entries(mappa).map(([id, v]) => ({ id, ...clona(v) }));

  /* --- invio della coda --- */
  async function invia() {
    if (inInvio || !coda.length || !online()) { avvisa(); return; }
    inInvio = true; errore = null; avvisa();
    try {
      while (coda.length && online()) {
        const op = coda[0];
        try {
          if (op.tipo === "remove") await conTimeout(remoto.remove(op.name, op.id), ATTESA_SCRITTURA);
          else await conTimeout(remoto[op.tipo](op.name, op.id, op.dati), ATTESA_SCRITTURA);
        } catch (e) {
          if (!definitivo(e)) {
            errore = "Connessione instabile: riprovo tra poco";
            clearTimeout(riprova); riprova = setTimeout(invia, pausa); pausa = Math.min(pausa * 2, 120000);
            break;
          }
          console.error("Modifica scartata dal server", op, e);
          errore = `Una modifica (${op.name}) è stata rifiutata dal server`;
        }
        coda.shift();
        await salvaCoda();
        avvisa();
      }
      if (!coda.length) { pausa = 15000; segnaSincronizzato(); }
    } finally {
      inInvio = false;
      avvisa();
    }
  }

  async function scrivi(op) {
    await pronta;
    op = { ...op, dati: clona(op.dati), ts: Date.now(), n: Date.now() + Math.random() };
    // copia locale subito aggiornata (serve offline e per le letture successive)
    if (!SENZA_COPIA.has(op.name)) {
      const mappa = await leggiColl(op.name);
      applica(mappa, op);
      await scriviColl(op.name, mappa);
    }
    // con rete e coda vuota si scrive direttamente; altrimenti si accoda per non cambiare l'ordine
    if (online() && !coda.length) {
      try {
        if (op.tipo === "remove") await conTimeout(remoto.remove(op.name, op.id), ATTESA_SCRITTURA);
        else await conTimeout(remoto[op.tipo](op.name, op.id, op.dati), ATTESA_SCRITTURA);
        segnaSincronizzato();
        return;
      } catch (e) {
        if (definitivo(e)) throw e;   // es. permessi: lo deve sapere chi ha chiamato
      }
    }
    coda.push(op);
    await salvaCoda();
    avvisa();
    invia();
  }

  // Lettura dal server; { ok: false } se non c'è rete o non risponde in tempo
  async function leggiRemoto(remota) {
    await pronta;
    if (online()) {
      try {
        const dati = await conTimeout(remota(), ATTESA_LETTURA);
        if (!coda.length) segnaSincronizzato();
        return { ok: true, dati };
      }
      catch (e) { if (definitivo(e)) throw e; }
    }
    return { ok: false };
  }

  // Lettura solo dal server (collezioni senza copia locale)
  async function soloRete(remota) {
    const { ok, dati } = await leggiRemoto(remota);
    if (!ok) throw Object.assign(new Error("Serve la connessione per aprire questo file"), { rete: true });
    return dati;
  }

  // Connessione: navigator.onLine + .info/connected di Realtime Database
  const cambiaRete = () => { avvisa(); if (online()) invia(); };
  addEventListener("online", cambiaRete);
  addEventListener("offline", cambiaRete);
  // .info/connected dice subito "false" all'avvio: lo si considera solo dopo una prima connessione o dopo 6 s
  let maiConnesso = true;
  if (remoto.onConnessione) {
    maiConnesso = false;
    const avvio = Date.now();
    setTimeout(() => { if (!maiConnesso && connesso !== true) { connesso = false; cambiaRete(); } }, 6000);
    remoto.onConnessione((c) => {
      if (c) { maiConnesso = true; connesso = true; }
      else if (maiConnesso || Date.now() - avvio > 6000) connesso = false;
      cambiaRete();
    });
  }

  return {
    ...remoto,
    offline: true,
    get user() { return remoto.user; },

    onAuth(cb) {
      return remoto.onAuth(async (u) => {
        uid = u?.uid || null;
        pronta = (async () => {
          coda = uid ? (await idbGet(chiave("coda"))) || [] : [];
          // copie fatte dalla 1.19.0 di collezioni che ora non si copiano più
          if (uid) for (const n of SENZA_COPIA) await idbDel(chiave("coll", n)).catch(() => {});
        })().catch(() => { coda = []; });
        await pronta;
        avvisa();
        if (uid) invia();
        cb(u);
      });
    },

    async list(name) {
      if (SENZA_COPIA.has(name)) return soloRete(() => remoto.list(name));
      const { ok, dati } = await leggiRemoto(() => remoto.list(name));
      if (ok) {
        const mappa = Object.fromEntries(dati.map(({ id, ...v }) => [id, v]));
        await scriviColl(name, mappa);
        return lista(conCoda(name, mappa));
      }
      return lista(conCoda(name, await leggiColl(name)));
    },

    async listRange(name, field, from, to) {
      if (SENZA_COPIA.has(name)) return soloRete(() => remoto.listRange(name, field, from, to));
      const { ok, dati } = await leggiRemoto(() => remoto.listRange(name, field, from, to));
      const mappa = await leggiColl(name);
      if (ok) {
        // sostituisce nella copia locale solo i documenti di quell'intervallo
        for (const [id, v] of Object.entries(mappa)) if (v[field] >= from && v[field] <= to) delete mappa[id];
        dati.forEach(({ id, ...v }) => { mappa[id] = v; });
        await scriviColl(name, mappa);
      }
      return lista(conCoda(name, mappa)).filter((d) => d[field] >= from && d[field] <= to);
    },

    async get(name, id) {
      if (SENZA_COPIA.has(name)) return soloRete(() => remoto.get(name, id));
      const { ok, dati } = await leggiRemoto(() => remoto.get(name, id));
      const mappa = await leggiColl(name);
      if (ok) {
        if (dati) { const { id: _, ...v } = dati; mappa[id] = v; } else delete mappa[id];
        await scriviColl(name, mappa);
      }
      conCoda(name, mappa);
      return mappa[id] ? { id, ...clona(mappa[id]) } : null;
    },

    set: (name, id, dati) => scrivi({ tipo: "set", name, id, dati }),
    update: (name, id, dati) => scrivi({ tipo: "update", name, id, dati }),
    remove: (name, id) => scrivi({ tipo: "remove", name, id }),

    /* --- per l'indicatore --- */
    statoSync: stato,
    onStatoSync(cb) { const f = (e) => cb(e.detail); bus.addEventListener("stato", f); cb(stato()); return () => bus.removeEventListener("stato", f); },
    sincronizzaOra: invia,
  };
}
