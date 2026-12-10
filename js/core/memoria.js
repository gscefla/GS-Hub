// Memoria breve delle letture (dal 1.20.0).
// Più moduli chiedono le stesse collezioni quasi insieme (es. la Dashboard legge le commesse per l'elenco,
// per i clienti e per i suggerimenti): qui le richieste uguali diventano una sola lettura dal database,
// e il risultato vale per qualche secondo. Ogni scrittura su una collezione la fa rileggere.
// Ogni chiamata riceve una copia dei dati, così un modulo può modificarli senza toccare quelli degli altri.

const VALIDITA_MS = 30000;
const copia = (v) => (v == null ? v : structuredClone(v));

export function conMemoria(store) {
  const memoria = new Map();   // chiave → { quando, promessa }
  const versione = new Map();  // collezione → numero che sale a ogni scrittura
  const ver = (name) => versione.get(name) || 0;

  function dimentica(name) {
    versione.set(name, ver(name) + 1);
    for (const k of memoria.keys()) if (k.startsWith(name + "|")) memoria.delete(k);
  }

  function ricorda(name, chiave, leggi) {
    const k = `${name}|${chiave}`;
    const m = memoria.get(k);
    if (m && Date.now() - m.quando < VALIDITA_MS) return m.promessa.then(copia);
    const v = ver(name);
    const promessa = leggi();
    memoria.set(k, { quando: Date.now(), promessa });
    // un errore non si ricorda; un risultato arrivato dopo una scrittura nemmeno (potrebbe essere vecchio)
    promessa.then(() => { if (ver(name) !== v && memoria.get(k)?.promessa === promessa) memoria.delete(k); },
      () => { if (memoria.get(k)?.promessa === promessa) memoria.delete(k); });
    return promessa.then(copia);
  }

  const s = Object.create(store);   // eredita tutto il resto (user, onAuth, stato della sincronizzazione…)
  s.list = (name) => ricorda(name, "*", () => store.list(name));
  s.listRange = (name, field, from, to) => ricorda(name, `${field}:${from}:${to}`, () => store.listRange(name, field, from, to));
  s.get = (name, id) => ricorda(name, `#${id}`, () => store.get(name, id));
  for (const op of ["set", "update", "remove"]) {
    s[op] = async (name, ...args) => {
      dimentica(name);
      try { return await store[op](name, ...args); } finally { dimentica(name); }
    };
  }
  s.onAuth = (cb) => store.onAuth((u) => { memoria.clear(); cb(u); });
  s.dimenticaLetture = () => memoria.clear();
  // una lettura arrivata in ritardo ha aggiornato la copia offline: la prossima richiesta la rilegge
  store.onAggiornato?.((name) => dimentica(name));
  return s;
}
