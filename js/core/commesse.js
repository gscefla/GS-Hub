// Elenco commesse condiviso tra i moduli: users/{uid}/commesse/{chiave} = { nome }
import { esc } from "./ui.js";

export const COLL_COMMESSE = "commesse";
// Chiave sicura per Realtime Database (niente . # $ [ ] /)
export const chiaveCommessa = (nome) => encodeURIComponent(nome.trim().toLowerCase()).replace(/\./g, "%2E");

export async function caricaCommesse(store) {
  try {
    const lista = await store.list(COLL_COMMESSE);
    return [...new Set(lista.map((c) => (c.nome || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
  } catch (e) {
    console.warn("Commesse non caricate", e);
    return [];
  }
}

export async function registraCommessa(store, nome) {
  nome = (nome || "").trim();
  if (!nome) return;
  try { await store.update(COLL_COMMESSE, chiaveCommessa(nome), { nome }); } catch (e) { console.warn(e); }
}

export const STATI = {
  attiva: { label: "Attiva", cls: "Label--success" },
  sospesa: { label: "Sospesa", cls: "Label--attention" },
  chiusa: { label: "Chiusa", cls: "Label--secondary" },
};

/** Tutte le commesse con i loro dettagli, ordinate per nome. */
export async function caricaCommesseComplete(store) {
  const lista = await store.list(COLL_COMMESSE);
  return lista.filter((c) => c.nome).sort((a, b) => a.nome.localeCompare(b.nome, "it"));
}

/**
 * Rinomina una commessa: sposta la scheda sulla nuova chiave (tenendo i campi che il modulo non mostra,
 * come la cartella Drive) e aggiorna il nome nel Timesheet, nelle to-do e nello storico dei rimborsi km.
 */
export async function rinominaCommessa(store, vecchia, dati) {
  const nuovaChiave = chiaveCommessa(dati.nome);
  const vecchiaChiave = chiaveCommessa(vecchia);
  const { id: _id, aggiornato: _agg, ...scheda } = (await store.get(COLL_COMMESSE, vecchiaChiave)) || {};
  await store.set(COLL_COMMESSE, nuovaChiave, { ...scheda, ...dati });
  if (nuovaChiave !== vecchiaChiave) await store.remove(COLL_COMMESSE, vecchiaChiave);
  const stesso = (x) => (x || "").trim().toLowerCase() === vecchia.trim().toLowerCase();
  // le collezioni si leggono e aggiornano in parallelo; dentro ognuna una scrittura alla volta
  await Promise.all(["presenze", "todo", "rimborsi"].map(async (coll) => {
    const docs = await store.list(coll).catch(() => []);
    for (const d of docs.filter((d) => stesso(d.commessa))) {
      await store.update(coll, d.id, { commessa: dati.nome });
    }
  }));
  return nuovaChiave;
}

/** Mappa codice commessa (minuscolo) → cliente, per mostrare il cliente accanto al codice. */
export async function caricaClienti(store) {
  try {
    const lista = await store.list(COLL_COMMESSE);
    return new Map(lista.filter((c) => c.nome && c.cliente).map((c) => [c.nome.trim().toLowerCase(), c.cliente.trim()]));
  } catch (e) { console.warn("Clienti non caricati", e); return new Map(); }
}
export const clienteDi = (clienti, codice) => clienti?.get((codice || "").trim().toLowerCase()) || "";
/** HTML: codice + cliente in grigio (testo già sicuro). */
export function htmlCommessa(codice, clienti) {
  const cl = clienteDi(clienti, codice);
  return `${esc(codice)}${cl ? ` <span class="cm-cliente">${esc(cl)}</span>` : ""}`;
}
/** Testo semplice: "codice · cliente". */
export const testoCommessa = (codice, clienti) => { const cl = clienteDi(clienti, codice); return cl ? `${codice} · ${cl}` : codice; };
