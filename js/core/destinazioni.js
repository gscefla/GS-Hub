// Rubrica delle destinazioni del Rimborso km: ditta, indirizzo e km di andata e ritorno si salvano una volta
// e, quando riscrivi quella ditta nel modulo, indirizzo e km si compilano da soli.
// Dati: users/{uid}/destinazioni/{chiave} = { ditta, indirizzo, kmAndata, kmRitorno, usato? }
// (chiave = nome della ditta in minuscolo, come per le commesse). Il documento "_info" segna che la
// rubrica è già stata riempita una volta con le ditte dello storico (così non tornano dopo averle tolte).

import { chiaveCommessa } from "./commesse.js";
import { kmDi } from "./rimborso-pdf.js";

export const COLL_DESTINAZIONI = "destinazioni";
const INFO = "_info";

export const chiaveDitta = (ditta) => chiaveCommessa(ditta);
const num = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : 0; };

/** Destinazione pulita a partire da dati qualsiasi (voce della rubrica o rimborso dello storico). */
export function destinazioneDa(d) {
  const [a, r] = d.kmAndata !== undefined || d.kmRitorno !== undefined ? [d.kmAndata, d.kmRitorno] : kmDi(d);
  return { ditta: String(d.ditta || "").trim(), indirizzo: String(d.indirizzo ?? d.motivo ?? "").trim(), kmAndata: num(a), kmRitorno: num(r) };
}

/**
 * Rubrica ordinata per ditta. La prima volta (nessun "_info") la riempie con l'ultima visita a ogni ditta
 * dello storico dei rimborsi, così è già pronta senza ricopiare nulla.
 */
export async function caricaDestinazioni(store, storico = []) {
  let lista = await store.list(COLL_DESTINAZIONI).catch(() => []);
  if (!lista.some((d) => d.id === INFO)) {
    const ultime = new Map();
    [...storico].sort((a, b) => String(a.creato || "").localeCompare(String(b.creato || "")))
      .forEach((s) => { const d = destinazioneDa(s); if (d.ditta) ultime.set(chiaveDitta(d.ditta), { ...d, usato: s.creato || "" }); });
    const giaSalvate = new Set(lista.map((d) => d.id));
    const nuove = [...ultime].filter(([k]) => !giaSalvate.has(k));
    try {
      await Promise.all(nuove.map(([k, d]) => store.set(COLL_DESTINAZIONI, k, d)));
      await store.set(COLL_DESTINAZIONI, INFO, { importata: new Date().toISOString() });
      lista = [...lista, ...nuove.map(([id, d]) => ({ id, ...d }))];
    } catch (e) { console.warn("Rubrica non riempita dallo storico", e); }
  }
  return lista.filter((d) => d.id !== INFO && d.ditta).sort((a, b) => a.ditta.localeCompare(b.ditta, "it"));
}

/** Cerca la ditta nella rubrica (maiuscole e spazi non contano). */
export const trovaDestinazione = (rubrica, ditta) => {
  const k = chiaveDitta(String(ditta || ""));
  return k ? rubrica.find((d) => d.id === k) || null : null;
};

/** Salva (o aggiorna) una destinazione; se cambia il nome della ditta toglie la voce vecchia. Restituisce la voce salvata. */
export async function salvaDestinazione(store, dati, vecchiaChiave = null) {
  const d = destinazioneDa(dati);
  if (!d.ditta) return null;
  const id = chiaveDitta(d.ditta);
  const voce = { ...d, usato: dati.usato || new Date().toISOString() };
  await store.set(COLL_DESTINAZIONI, id, voce);
  if (vecchiaChiave && vecchiaChiave !== id) await store.remove(COLL_DESTINAZIONI, vecchiaChiave);
  return { id, ...voce };
}

export const rimuoviDestinazione = (store, id) => store.remove(COLL_DESTINAZIONI, id);
