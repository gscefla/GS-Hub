// Chiusura del mese (dal 1.33.0): a cavallo della fine del mese la Dashboard mostra cosa manca per chiuderlo
// (giorni del Timesheet vuoti, report UTE, rimborsi km e richieste ancora da inviare).
// Quando mostrarlo e cosa controllare si sceglie nel Profilo: profilo.chiusura (salvato nel database).
// I report UTE generati si ricordano in users/{uid}/ute/{id} = { da, a, creato, nome } (core/ute-dialogo.js).
import { iso, festivita, isWeekend, recordVuoto } from "../modules/presenze.js";
import { stato } from "./pratiche.js";

export const COLL_UTE = "ute";

export const CHIUSURA_DEFAULT = {
  attiva: true,
  giorniPrima: 2,   // da quanti giorni lavorativi prima della fine del mese (0 = dal primo del mese dopo)
  finoAl: 5,        // fino a che giorno del mese dopo (compreso)
  giorni: true, ute: true, rimborsi: true, richieste: true,
};

export const CONTROLLI = [
  { id: "giorni", label: "Giorni del Timesheet compilati" },
  { id: "ute", label: "Report UTE generato" },
  { id: "rimborsi", label: "Rimborsi km inviati" },
  { id: "richieste", label: "Ferie e permessi inviati" },
];

export const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

export function impostazioni(profilo) {
  const c = profilo?.chiusura && typeof profilo.chiusura === "object" ? profilo.chiusura : {};
  return { ...CHIUSURA_DEFAULT, ...c };
}

/** Giorni lavorativi (lun–ven non festivi) del mese, come AAAA-MM-GG */
export function lavorativi(anno, mese) {
  const out = [], fest = festivita(anno);
  for (const d = new Date(anno, mese, 1); d.getMonth() === mese; d.setDate(d.getDate() + 1)) {
    if (!isWeekend(d) && !fest[iso(d)]) out.push(iso(d));
  }
  return out;
}

/** Periodo in cui si mostra la chiusura del mese (anno, mese): { da, a } come AAAA-MM-GG */
export function periodo(anno, mese, imp) {
  const lav = lavorativi(anno, mese);
  const primoDopo = new Date(anno, mese + 1, 1);
  const da = imp.giorniPrima > 0 && lav.length ? lav[Math.max(0, lav.length - imp.giorniPrima)] : iso(primoDopo);
  const a = iso(new Date(anno, mese + 1, Math.max(1, Number(imp.finoAl) || 1)));
  return { da, a };
}

/** Il mese da chiudere oggi ({ anno, mese }), oppure null se non è il momento */
export function meseDaChiudere(imp, now = new Date()) {
  if (!imp.attiva) return null;
  const oggi = iso(now);
  for (const scarto of [0, -1]) {
    const d = new Date(now.getFullYear(), now.getMonth() + scarto, 1);
    const p = periodo(d.getFullYear(), d.getMonth(), imp);
    if (oggi >= p.da && oggi <= p.a) return { anno: d.getFullYear(), mese: d.getMonth() };
  }
  return null;
}

/**
 * Stato dei controlli per il mese. dati: { records (per data), ute[], rimborsi[], richieste[], primoCompilato }.
 * Restituisce un elenco di { id, label, fatto, ... } solo per i controlli attivi.
 */
export function controlli(anno, mese, imp, dati, now = new Date()) {
  const oggi = iso(now);
  const lav = lavorativi(anno, mese);
  const fineMese = iso(new Date(anno, mese + 1, 0));
  const out = [];
  if (imp.giorni) {
    const vuoti = lav.filter((k) => k < oggi && (!dati.primoCompilato || k >= dati.primoCompilato) && recordVuoto(dati.records[k]));
    const restano = lav.filter((k) => k >= oggi).length;
    out.push({ id: "giorni", label: "Timesheet", fatto: !vuoti.length, vuoti, restano });
  }
  if (imp.ute) {
    // fatto se i report generati coprono tutti i giorni lavorativi del mese
    const periodi = (dati.ute || []).filter((u) => u && u.da && u.a);
    const scoperti = lav.filter((k) => !periodi.some((u) => u.da <= k && k <= u.a));
    const ultimo = periodi.filter((u) => u.a >= `${fineMese.slice(0, 8)}01` && u.da <= fineMese).sort((x, y) => (y.creato || 0) - (x.creato || 0))[0];
    out.push({ id: "ute", label: "Report UTE", fatto: lav.length > 0 && !scoperti.length, scoperti, ultimo });
  }
  if (imp.rimborsi) {
    const da = (dati.rimborsi || []).filter((s) => stato("rimborsi", s).id === "dainviare" && (!s.dataIncarico || s.dataIncarico <= fineMese));
    out.push({ id: "rimborsi", label: "Rimborsi km", fatto: !da.length, n: da.length });
  }
  if (imp.richieste) {
    const da = (dati.richieste || []).filter((s) => stato("richieste", s).id === "dainviare");
    out.push({ id: "richieste", label: "Ferie e permessi", fatto: !da.length, n: da.length });
  }
  return out;
}

const CHIAVE = "gs:chiusura-nascosta";
export const nascostaOggi = (oggi) => localStorage.getItem(CHIAVE) === oggi;
export const nascondiOggi = (oggi) => localStorage.setItem(CHIAVE, oggi);

/** Frase che descrive quando compare, per il Profilo: "dal 29 dicembre al 5 gennaio" */
export function descriviPeriodo(imp, now = new Date()) {
  if (!imp.attiva) return "Non compare in Dashboard.";
  // il prossimo periodo che non è ancora finito
  const oggi = iso(now);
  let d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  let p = periodo(d.getFullYear(), d.getMonth(), imp);
  if (oggi > p.a) { d = new Date(now.getFullYear(), now.getMonth(), 1); p = periodo(d.getFullYear(), d.getMonth(), imp); }
  const f = (k) => new Date(k + "T12:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "long" });
  return `${oggi >= p.da ? "Adesso compare per" : "Prossima volta, per"} ${MESI[d.getMonth()]}: da ${f(p.da)} a ${f(p.a)}.`;
}
