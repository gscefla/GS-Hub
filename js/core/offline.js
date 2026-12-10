// Modalità offline (dal 1.19.0).
// Avvolge lo store remoto (Realtime Database) con:
//  - una copia locale dei dati in IndexedDB, per utente e per collezione: si legge da lì quando non c'è rete;
//  - una coda delle modifiche (set/update/remove) fatte senza rete, salvata anch'essa in IndexedDB,
//    che si invia in ordine appena la connessione torna (vince l'ultima scrittura).
// Lo stato (sincronizzato / sincronizzazione / offline + numero di modifiche in attesa) lo mostra core/stato-sync.js.
//
// La copia locale = dati del server + modifiche in coda applicate sopra.
// Dal 1.21.0: se la copia ha già i dati chiesti, il server ha 1,5 s per rispondere, poi si mostra la copia
// e la lettura finisce in background; una scrittura lenta non viene più inviata due volte;
// all'uscita dall'account copia e coda si tolgono dal dispositivo.

const DB_NOME = "gshub-offline";
const ATTESA_LETTURA = 7000;   // ms: oltre, si usa la copia locale
const ATTESA_SCRITTURA = 9000; // ms: oltre, la modifica va in coda
const ATTESA_CON_COPIA = 1500; // ms: se la copia locale ha già i dati, oltre si mostra quella e il server aggiorna dopo
const ATTESA_RETE_LENTA = 300; // ms: lo stesso, quando l'ultima lettura è già arrivata in ritardo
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
async function idbSvuota(prefisso) {
  const db = await apriDb();
  const chiavi = await new Promise((ok, ko) => { const r = db.transaction("kv").objectStore("kv").getAllKeys(); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  await Promise.all(chiavi.filter((k) => String(k).startsWith(prefisso)).map((k) => idbDel(k)));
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
  // Ogni collezione è una sola voce in IndexedDB: le modifiche alla stessa collezione passano una alla volta,
  // così due scritture vicine non si sovrascrivono a vicenda nella copia.
  const code = new Map();
  const inSerie = (name, fn) => {
    const p = (code.get(name) || Promise.resolve()).then(fn, fn);
    code.set(name, p.catch(() => {}));
    return p;
  };
  const scritture = new Map();   // collezione → numero di scritture fatte (per non salvare letture superate)
  const nScritture = (name) => scritture.get(name) || 0;
  const leggiColl = async (name) => (await idbGet(chiave("coll", name))) || {};
  const scriviColl = (name, mappa) => idbSet(chiave("coll", name), mappa);
  const salvaCoda = () => idbSet(chiave("coda"), coda);
  const conCoda = (name, mappa) => { coda.filter((o) => o.name === name).forEach((o) => applica(mappa, o)); return mappa; };
  const lista = (mappa) => Object.entries(mappa).map(([id, v]) => ({ id, ...clona(v) }));

  // Cosa c'è già nella copia di una collezione: tutta (list) o solo alcuni intervalli (listRange)
  const leggiCaricato = async (name) => (await idbGet(chiave("caricato", name))) || { tutto: false, intervalli: [] };
  async function copiaCopre(name, field, from, to) {
    const c = await leggiCaricato(name);
    return c.tutto || (field != null && c.intervalli.some(([f, a, b]) => f === field && a <= from && b >= to));
  }
  async function segnaCaricato(name, intervallo) {
    const c = await leggiCaricato(name);
    if (!intervallo) c.tutto = true;
    else if (!c.intervalli.some((x) => x.join() === intervallo.join())) c.intervalli = [...c.intervalli, intervallo].slice(-20);
    await idbSet(chiave("caricato", name), c);
  }

  // Dati arrivati dal server → copia locale (a meno che nel frattempo ci sia stata una scrittura:
  // in quel caso la copia, che ha già la modifica, è più nuova di quello che è arrivato)
  function salvaLettura(name, prima, aggiorna) {
    return inSerie(name, async () => {
      const mappa = await leggiColl(name);
      if (nScritture(name) !== prima) return mappa;
      aggiorna(mappa);
      await scriviColl(name, mappa);
      return mappa;
    });
  }
  const salvaLista = (name, prima, dati) => salvaLettura(name, prima, (m) => {
    for (const k of Object.keys(m)) delete m[k];
    dati.forEach(({ id, ...v }) => { m[id] = v; });
  }).then(async (m) => { await segnaCaricato(name); return m; });
  const salvaRange = (name, prima, dati, field, from, to) => salvaLettura(name, prima, (m) => {
    // sostituisce nella copia locale solo i documenti di quell'intervallo
    for (const [id, v] of Object.entries(m)) if (v[field] >= from && v[field] <= to) delete m[id];
    dati.forEach(({ id, ...v }) => { m[id] = v; });
  }).then(async (m) => { await segnaCaricato(name, [field, from, to]); return m; });
  const salvaDoc = (name, prima, id, dati) => salvaLettura(name, prima, (m) => {
    if (dati) { const { id: _, ...v } = dati; m[id] = v; } else delete m[id];
  });

  // Una lettura arrivata tardi ha aggiornato la copia: chi tiene i dati in memoria (core/memoria.js) li rilegga
  const avvisaAggiornato = (name) => bus.dispatchEvent(new CustomEvent("aggiornato", { detail: name }));

  /* --- invio --- */
  // Scritture partite direttamente ma lente (oltre ATTESA_SCRITTURA): Realtime Database le tiene comunque
  // in sospeso e le completa da solo quando può. Restano in coda (per non perderle se l'app si chiude),
  // ma al momento dell'invio si aspetta quella già partita invece di mandarla una seconda volta.
  const pendenti = new Map();   // op.n → promessa della scrittura già partita
  const chiamaRemoto = (op) => (op.tipo === "remove" ? remoto.remove(op.name, op.id) : remoto[op.tipo](op.name, op.id, op.dati));

  async function invia() {
    if (inInvio || !coda.length || !online()) { avvisa(); return; }
    inInvio = true; errore = null; avvisa();
    try {
      while (coda.length && online()) {
        const op = coda[0];
        try {
          await conTimeout(pendenti.get(op.n) || chiamaRemoto(op), ATTESA_SCRITTURA);
        } catch (e) {
          if (!definitivo(e)) {
            if (pendenti.get(op.n)) pendenti.get(op.n).catch(() => pendenti.delete(op.n));   // se fallisce davvero, al prossimo giro si rimanda
            errore = "Connessione instabile: riprovo tra poco";
            clearTimeout(riprova); riprova = setTimeout(invia, pausa); pausa = Math.min(pausa * 2, 120000);
            break;
          }
          console.error("Modifica scartata dal server", op, e);
          errore = `Una modifica (${op.name}) è stata rifiutata dal server`;
        }
        pendenti.delete(op.n);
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
    scritture.set(op.name, nScritture(op.name) + 1);
    // copia locale subito aggiornata (serve offline e per le letture successive)
    let primaDellaModifica = null;
    if (!SENZA_COPIA.has(op.name)) {
      await inSerie(op.name, async () => {
        const mappa = await leggiColl(op.name);
        primaDellaModifica = op.id in mappa ? clona(mappa[op.id]) : undefined;
        applica(mappa, op);
        await scriviColl(op.name, mappa);
      });
    }
    // con rete e coda vuota si scrive direttamente; altrimenti si accoda per non cambiare l'ordine
    if (online() && !coda.length) {
      const invio = chiamaRemoto(op);
      invio.catch(() => {});   // l'esito si gestisce sotto (o all'invio della coda)
      try {
        await conTimeout(invio, ATTESA_SCRITTURA);
        segnaSincronizzato();
        return;
      } catch (e) {
        if (definitivo(e)) {
          // es. permessi: la copia locale torna com'era e lo deve sapere chi ha chiamato
          if (!SENZA_COPIA.has(op.name)) await inSerie(op.name, async () => {
            const mappa = await leggiColl(op.name);
            if (primaDellaModifica === undefined) delete mappa[op.id]; else mappa[op.id] = primaDellaModifica;
            await scriviColl(op.name, mappa);
          });
          throw e;
        }
        if (e.rete) pendenti.set(op.n, invio);   // lenta, non fallita: la si aspetta al momento dell'invio
      }
    }
    coda.push(op);
    await salvaCoda();
    avvisa();
    invia();
  }

  let reteLenta = false;
  // Lettura dal server.
  // - { ok: true, dati } se arriva in tempo;
  // - { ok: false } senza rete o se non risponde entro ATTESA_LETTURA;
  // - se la copia locale ha già quei dati, si aspetta il server solo ATTESA_CON_COPIA: oltre si usa la copia
  //   e la lettura continua in background ({ ok: false, tardi: promessa }).
  async function leggiRemoto(remota, conCopia = false) {
    await pronta;
    if (!online()) return { ok: false };
    const lettura = conTimeout(remota(), ATTESA_LETTURA);
    const fatto = (dati) => { if (!coda.length) segnaSincronizzato(); return dati; };
    if (!conCopia) {
      try { return { ok: true, dati: fatto(await lettura) }; }
      catch (e) { if (definitivo(e)) throw e; return { ok: false }; }
    }
    // se l'ultima lettura è arrivata tardi la rete è lenta: si aspetta ancora meno
    const presto = await Promise.race([
      lettura.then((dati) => ({ ok: true, dati }), (e) => ({ errore: e })),
      new Promise((ok) => setTimeout(() => ok(null), reteLenta ? ATTESA_RETE_LENTA : ATTESA_CON_COPIA)),
    ]);
    if (presto?.ok) { reteLenta = false; return { ok: true, dati: fatto(presto.dati) }; }
    if (presto?.errore) { if (definitivo(presto.errore)) throw presto.errore; return { ok: false }; }
    reteLenta = true;
    return { ok: false, tardi: lettura.then((d) => { reteLenta = false; return fatto(d); }) };
  }

  // Lettura solo dal server (collezioni senza copia locale)
  async function soloRete(remota) {
    const { ok, dati } = await leggiRemoto(remota);
    if (!ok) throw Object.assign(new Error("Serve la connessione per aprire questo file"), { rete: true });
    return dati;
  }

  // Lettura tardiva: aggiorna la copia in background e avvisa
  const dopo = (tardi, salva, name) => { tardi?.then(salva).then(() => avvisaAggiornato(name)).catch(() => {}); };

  /* --- uscita --- */
  // Toglie dal dispositivo la copia e la coda dell'utente (all'uscita dall'account)
  async function svuotaDispositivo() {
    if (!uid) return;
    await idbSvuota(uid + "|");
    coda = []; pendenti.clear();
    localStorage.removeItem("gs:sync-ultima"); ultima = null;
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
      const prima = nScritture(name);
      const r = await leggiRemoto(() => remoto.list(name), await copiaCopre(name));
      if (r.ok) return lista(conCoda(name, await salvaLista(name, prima, r.dati)));
      dopo(r.tardi, (dati) => salvaLista(name, prima, dati), name);
      return lista(conCoda(name, await leggiColl(name)));
    },

    async listRange(name, field, from, to) {
      if (SENZA_COPIA.has(name)) return soloRete(() => remoto.listRange(name, field, from, to));
      const prima = nScritture(name);
      const r = await leggiRemoto(() => remoto.listRange(name, field, from, to), await copiaCopre(name, field, from, to));
      let mappa;
      if (r.ok) mappa = await salvaRange(name, prima, r.dati, field, from, to);
      else { dopo(r.tardi, (dati) => salvaRange(name, prima, dati, field, from, to), name); mappa = await leggiColl(name); }
      return lista(conCoda(name, mappa)).filter((d) => d[field] >= from && d[field] <= to);
    },

    async get(name, id) {
      if (SENZA_COPIA.has(name)) return soloRete(() => remoto.get(name, id));
      const prima = nScritture(name);
      const r = await leggiRemoto(() => remoto.get(name, id), await copiaCopre(name));
      let mappa;
      if (r.ok) mappa = await salvaDoc(name, prima, id, r.dati);
      else { dopo(r.tardi, (dati) => salvaDoc(name, prima, id, dati), name); mappa = await leggiColl(name); }
      conCoda(name, mappa);
      return mappa[id] ? { id, ...clona(mappa[id]) } : null;
    },

    /** Esce dall'account togliendo dal dispositivo la copia dei dati e le modifiche non inviate. */
    async signOut() {
      await pronta;
      await svuotaDispositivo().catch((e) => console.warn("Copia locale non svuotata", e));
      return remoto.signOut();
    },

    set: (name, id, dati) => scrivi({ tipo: "set", name, id, dati }),
    update: (name, id, dati) => scrivi({ tipo: "update", name, id, dati }),
    remove: (name, id) => scrivi({ tipo: "remove", name, id }),

    /* --- per l'indicatore --- */
    statoSync: stato,
    onStatoSync(cb) { const f = (e) => cb(e.detail); bus.addEventListener("stato", f); cb(stato()); return () => bus.removeEventListener("stato", f); },
    sincronizzaOra: invia,
    /** cb(nome collezione) quando una lettura arrivata tardi ha aggiornato la copia locale. */
    onAggiornato(cb) { const f = (e) => cb(e.detail); bus.addEventListener("aggiornato", f); return () => bus.removeEventListener("aggiornato", f); },
  };
}
