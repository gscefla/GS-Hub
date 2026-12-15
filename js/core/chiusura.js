// Chiusura del mese (dal 1.33.0): a cavallo della fine del mese la Dashboard mostra cosa manca per chiuderlo
// (giorni del Timesheet vuoti, report UTE, rimborsi km e richieste ancora da inviare).
// Quando mostrarlo e cosa controllare si sceglie in Impostazioni: profilo.chiusura (salvato nel database).
// Dal 1.34.0 il mese può chiudersi in un giorno diverso dalla fine (es. il 26): il periodo di dicembre
// va allora dal 27 novembre al 26 dicembre, e "prima" e "dopo" si contano da quel giorno.
// I report UTE generati si ricordano in users/{uid}/ute/{id} = { da, a, creato, nome } (core/ute-dialogo.js).
import { iso, festivita, isWeekend, recordVuoto } from "../modules/presenze.js";
import { stato } from "./pratiche.js";

export const COLL_UTE = "ute";

export const CHIUSURA_DEFAULT = {
  attiva: true,
  giorno: 0,        // giorno di chiusura del mese (1–31; 0 = ultimo giorno del mese). Dal 1.34.0
  giorniPrima: 2,   // da quanti giorni lavorativi prima della chiusura (0 = dal giorno dopo la chiusura)
  finoAl: 5,        // fino a quanti giorni dopo la chiusura (con chiusura a fine mese = giorno del mese dopo)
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

const giornoDopo = (k, n = 1) => { const d = new Date(k + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };

/** Giorni lavorativi (lun–ven non festivi) tra due date comprese, come AAAA-MM-GG */
export function lavorativiTra(da, a) {
  const out = [];
  for (const d = new Date(da + "T12:00"); iso(d) <= a; d.setDate(d.getDate() + 1)) {
    if (!isWeekend(d) && !festivita(d.getFullYear())[iso(d)]) out.push(iso(d));
  }
  return out;
}

/** Giorno di chiusura del mese (anno, mese): il giorno scelto, o l'ultimo del mese se è più corto */
export function chiusuraDi(anno, mese, imp) {
  const ultimo = new Date(anno, mese + 1, 0).getDate();
  const g = Number(imp.giorno) > 0 ? Math.min(Number(imp.giorno), ultimo) : ultimo;
  return iso(new Date(anno, mese, g));
}

/** Periodo di lavoro che si chiude nel mese (anno, mese): dal giorno dopo la chiusura precedente alla chiusura */
export function periodoMese(anno, mese, imp) {
  return { inizio: giornoDopo(chiusuraDi(mese === 0 ? anno - 1 : anno, (mese + 11) % 12, imp)), fine: chiusuraDi(anno, mese, imp) };
}

/** Periodo in cui si mostra la chiusura del mese (anno, mese): { da, a } come AAAA-MM-GG */
export function periodo(anno, mese, imp) {
  const { inizio, fine } = periodoMese(anno, mese, imp);
  const lav = lavorativiTra(inizio, fine);
  const da = imp.giorniPrima > 0 && lav.length ? lav[Math.max(0, lav.length - imp.giorniPrima)] : giornoDopo(fine);
  return { da, a: giornoDopo(fine, Math.max(1, Number(imp.finoAl) || 1)) };
}

/** Il mese da chiudere oggi ({ anno, mese, inizio, fine }), oppure null se non è il momento */
export function meseDaChiudere(imp, now = new Date()) {
  if (!imp.attiva) return null;
  const oggi = iso(now);
  for (const scarto of [-1, 0, 1]) {
    const d = new Date(now.getFullYear(), now.getMonth() + scarto, 1);
    const p = periodo(d.getFullYear(), d.getMonth(), imp);
    if (oggi >= p.da && oggi <= p.a) return { anno: d.getFullYear(), mese: d.getMonth(), ...periodoMese(d.getFullYear(), d.getMonth(), imp) };
  }
  return null;
}

/**
 * Stato dei controlli per il periodo m = { inizio, fine }. dati: { records (per data), ute[], rimborsi[], richieste[], primoCompilato }.
 * Restituisce un elenco di { id, label, fatto, ... } solo per i controlli attivi.
 */
export function controlli(m, imp, dati, now = new Date()) {
  const oggi = iso(now);
  const lav = lavorativiTra(m.inizio, m.fine);
  const out = [];
  if (imp.giorni) {
    // tutti i giorni lavorativi del periodo, anche quelli prima del primo giorno mai registrato
    // (dal 1.34.1: chiudere il mese vuol dire avere il periodo intero compilato)
    const vuoti = lav.filter((k) => k < oggi && recordVuoto(dati.records[k]));
    const restano = lav.filter((k) => k >= oggi).length;
    out.push({ id: "giorni", label: "Timesheet", fatto: !vuoti.length, vuoti, restano });
  }
  if (imp.ute) {
    // fatto se i report generati coprono tutti i giorni lavorativi del periodo
    const periodi = (dati.ute || []).filter((u) => u && u.da && u.a);
    const scoperti = lav.filter((k) => !periodi.some((u) => u.da <= k && k <= u.a));
    const ultimo = periodi.filter((u) => u.a >= m.inizio && u.da <= m.fine).sort((x, y) => (y.creato || 0) - (x.creato || 0))[0];
    out.push({ id: "ute", label: "Report UTE", fatto: lav.length > 0 && !scoperti.length, scoperti, lavorativi: lav.length, ultimo });
  }
  if (imp.rimborsi) {
    const da = (dati.rimborsi || []).filter((s) => stato("rimborsi", s).id === "dainviare" && (!s.dataIncarico || s.dataIncarico <= m.fine));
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

/** Frase che descrive quando compare, per il Profilo */
export function descriviPeriodo(imp, now = new Date()) {
  if (!imp.attiva) return "Non compare in Dashboard.";
  const oggi = iso(now);
  // il primo periodo che non è ancora finito
  let m = null;
  for (const scarto of [-1, 0, 1, 2]) {
    const d = new Date(now.getFullYear(), now.getMonth() + scarto, 1);
    const p = periodo(d.getFullYear(), d.getMonth(), imp);
    if (oggi <= p.a) { m = { mese: d.getMonth(), p, ...periodoMese(d.getFullYear(), d.getMonth(), imp) }; break; }
  }
  const f = (k) => new Date(k + "T12:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "long" });
  const g = (k) => new Date(k + "T12:00").toLocaleDateString("it-IT", { day: "numeric", month: "short" });
  return `${oggi >= m.p.da ? "Adesso compare per" : "Prossima volta, per"} ${MESI[m.mese]} (periodo ${g(m.inizio)} → ${g(m.fine)}): da ${f(m.p.da)} a ${f(m.p.a)}.`;
}
