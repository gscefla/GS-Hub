// Avanzamento progetti: fasi della commessa, percentuale, ore previste contro ore del Timesheet.
// Dati: le fasi stanno nella scheda della commessa, users/{uid}/commesse/{chiave}.fasi = [
//         { id, nome, stato: "dafare"|"incorso"|"fatta", scadenza: "AAAA-MM-GG", ore: numero }, … ]
//       il modello delle fasi (modificabile) in users/{uid}/impostazioni/fasi = { fasi: [{ nome, ore }] }

import { esc } from "./ui.js";

export const COLL_IMPOSTAZIONI = "impostazioni";
const ID_MODELLO = "fasi";

/** Fasi tipiche di una commessa di automazione: il modello di partenza. */
export const MODELLO_BASE = [
  { nome: "Offerta", ore: 8 },
  { nome: "Progettazione elettrica", ore: 40 },
  { nome: "Software PLC/HMI", ore: 80 },
  { nome: "FAT", ore: 16 },
  { nome: "Spedizione", ore: 4 },
  { nome: "Avviamento", ore: 40 },
  { nome: "Collaudo", ore: 16 },
];

export const STATI_FASE = {
  dafare: { label: "Da fare", cls: "is-dafare" },
  incorso: { label: "In corso", cls: "is-incorso" },
  fatta: { label: "Fatta", cls: "is-fatta" },
};
export const PROSSIMO_STATO = { dafare: "incorso", incorso: "fatta", fatta: "dafare" };

export async function caricaModello(store) {
  try {
    const m = await store.get(COLL_IMPOSTAZIONI, ID_MODELLO);
    if (Array.isArray(m?.fasi) && m.fasi.length) return m.fasi.map((f) => ({ ...f }));
  } catch (e) { console.warn("Modello fasi non caricato", e); }
  return MODELLO_BASE.map((f) => ({ ...f }));
}

/** Fasi nuove per una commessa, copiate dal modello (stato "da fare", senza date). */
export const nuoveFasiDaModello = (modello) =>
  modello.map((f, i) => ({ id: Date.now().toString(36) + i, nome: f.nome, ore: Number(f.ore) || 0, stato: "dafare", scadenza: "" }));
export const salvaModello = (store, fasi) => store.set(COLL_IMPOSTAZIONI, ID_MODELLO, { fasi });

/** Ore registrate nel Timesheet per ogni commessa (chiave = codice in minuscolo). */
export function orePerCommessa(presenze) {
  const m = new Map();
  for (const p of presenze) {
    const k = (p.commessa || "").trim().toLowerCase();
    if (!k || !(Number(p.ore) > 0)) continue;
    m.set(k, (m.get(k) || 0) + Number(p.ore));
  }
  return m;
}

const giorniTra = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5);

/**
 * Situazione di una commessa.
 * Percentuale: fasi fatte pesate sulle ore previste (una fase in corso vale metà);
 * se nessuna fase ha le ore, ogni fase pesa uguale.
 * livello: "ok" | "attenzione" (scadenza entro 7 giorni o ore oltre il 90%) | "critico" (fase in ritardo o ore superate).
 */
export function situazione(c, oreUsate, oggi) {
  const fasi = Array.isArray(c.fasi) ? c.fasi : [];
  const orePreviste = fasi.reduce((s, f) => s + (Number(f.ore) || 0), 0);
  const peso = (f) => (orePreviste ? Number(f.ore) || 0 : 1);
  const totPeso = fasi.reduce((s, f) => s + peso(f), 0);
  const fatto = fasi.reduce((s, f) => s + peso(f) * (f.stato === "fatta" ? 1 : f.stato === "incorso" ? 0.5 : 0), 0);
  const perc = totPeso ? Math.round((fatto / totPeso) * 100) : 0;
  const aperte = fasi.filter((f) => f.stato !== "fatta");
  const inRitardo = aperte.filter((f) => f.scadenza && f.scadenza < oggi);
  const prossima = aperte.filter((f) => f.scadenza).sort((a, b) => a.scadenza.localeCompare(b.scadenza))[0] || null;
  const attuale = fasi.find((f) => f.stato === "incorso") || aperte[0] || null;
  const usoOre = orePreviste ? oreUsate / orePreviste : 0;
  const motivi = [];
  if (inRitardo.length) motivi.push(inRitardo.length === 1 ? `in ritardo di ${giorniTra(inRitardo[0].scadenza, oggi)} gg` : `${inRitardo.length} fasi in ritardo`);
  if (orePreviste && oreUsate > orePreviste) motivi.push(`ore superate di ${fmt(oreUsate - orePreviste)}h`);
  let livello = motivi.length ? "critico" : "ok";
  if (livello === "ok") {
    if (prossima && giorniTra(oggi, prossima.scadenza) <= 7) { livello = "attenzione"; motivi.push(`scadenza ${quando(prossima.scadenza, oggi)}`); }
    if (orePreviste && usoOre >= 0.9) { livello = "attenzione"; motivi.push(`ore al ${Math.round(usoOre * 100)}%`); }
  }
  return {
    fasi, perc, orePreviste, oreUsate, usoOre, prossima, attuale, inRitardo, livello, motivi,
    finita: fasi.length > 0 && !aperte.length,
  };
}

const fmt = (n) => Number(n || 0).toLocaleString("it-IT", { maximumFractionDigits: 1 });
export const fmtOreBreve = fmt;
export const fmtGiorno = (k) => new Date(k + "T00:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "short" });

/** "12 dic · tra 3 giorni" / "scaduta da 2 giorni" (testo semplice). */
export function quando(k, oggi) {
  const g = giorniTra(oggi, k);
  if (g === 0) return "oggi";
  if (g === 1) return "domani";
  if (g > 1) return `tra ${g} giorni`;
  return g === -1 ? "scaduta ieri" : `scaduta da ${-g} giorni`;
}

/** Barra di avanzamento (HTML). */
export const htmlBarra = (perc, livello = "ok") =>
  `<span class="Av-barra is-${livello}" role="progressbar" aria-valuenow="${perc}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.max(0, Math.min(100, perc))}%"></span></span>`;

/** Ore usate / previste con mini barra (HTML). */
export function htmlOre(s) {
  if (!s.orePreviste) return `<span class="text-muted">${fmt(s.oreUsate)}h</span>`;
  const cls = s.oreUsate > s.orePreviste ? "is-critico" : s.usoOre >= 0.9 ? "is-attenzione" : "is-ok";
  return `<span class="Av-ore ${cls}"><strong>${fmt(s.oreUsate)}h</strong> <span class="text-muted">su ${fmt(s.orePreviste)}h</span></span>`;
}

export const htmlStatoFase = (st) => { const s = STATI_FASE[st] || STATI_FASE.dafare; return `<span class="Fase-stato ${s.cls}">${s.label}</span>`; };
