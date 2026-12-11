// Report UTE: file Excel (.xls, BIFF8) con le ore lavorate, uguale al modello aziendale campo per campo.
//
// Il formato (font, colori, bordi, larghezze, stampa) viene dal modello vero (js/core/ute-modello.js,
// generato da tools/ute-modello.py); qui si scrivono solo le celle, come nel modello:
//   riga 1  nome "Cognome Nome" (giallo), "Ore/numero" sopra la quantità, "Data" sopra la data
//   riga 2  intestazioni
//   righe   una per giorno lavorato: 220 · 230 · 64405 · ore · PZ · (costo) · =ROUND(D*F;2) ·
//           PREST. PROFESSIONALI · data · commessa (Progetto) · 3317 · · · note (DescrizioneProgetto) · ore smart
//   poi 3 righe vuote, TRASF. e RIMBORSI.
// Si esportano solo i giorni lavorati (Ufficio, Smart working, Trasferta, Permesso) con ore > 0:
// ferie, malattia e festivi no. Le ore in smart working vanno sia in "Quantità ordinaria" sia in "ORE Smart working".

import { GLOBALI_PRIMA, POS_BOUNDSHEET, GLOBALI_DOPO, FOGLIO_PRIMA, FOGLIO_DOPO } from "./ute-modello.js";

export const TIPI_UTE = ["lavoro", "smart", "trasferta", "permesso"];
export const PERCORSO_UTE = "Timesheet/UTE";

/** Giorni da esportare tra da e a (AAAA-MM-GG, compresi), in ordine di data. */
export function righeUte(records, da, a) {
  return Object.values(records)
    .filter((r) => r?.data && r.data >= da && r.data <= a && TIPI_UTE.includes(r.tipo) && Number(r.ore) > 0)
    .sort((x, y) => x.data.localeCompare(y.data))
    .map((r) => ({ data: r.data, ore: Number(r.ore), commessa: r.commessa || "", note: r.note || "", smart: r.tipo === "smart" }));
}

/** Nome del file: AAAA_MM_COGNOME_NOME_UTE.xls */
export function nomeFileUte(anno, mese, cognome, nome) {
  const parte = (s) => String(s || "").trim().toUpperCase().replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "_");
  return [anno, String(mese).padStart(2, "0"), parte(cognome), parte(nome)].filter(Boolean).join("_") + "_UTE.xls";
}

/* ---------- Stili del modello (indici XF), colonne A…O ---------- */
const XF = {
  titolo:   [135, 123, 123, 167, 123, 123, 123, 123, 167, 123, 123, 123, 123, 121, 123],
  testata:  [134, 143, 134, 153, 134, 134, 134, 134, 141, 139, 134, 134, 134, 139, 168],
  giorno:   [122, 122, 173, 174, 175, 176, 177, 175, 178, 179, 177, 132, 145, 160, 169], // primo giorno
  giorni:   [122, 122, 144, 174, 131, 162, 127, 131, 172, 157, 127, 132, 145, 160, 169], // dal secondo in poi
  vuota:    [122, 122, 144, 154, 131, 162, 127, 131, 171, 157, 127, 132, 145, 160, 169],
  stacco:   [122, 122, 144, 155, 131, 163, 127, 131, 171, 158, 127, 132, 145, 160, 169],
  trasf:    [122, 122, 144, 155, 131, 162, 127, 165, 171, 158, 127, 132, 146, 160, 169],
  rimborsi: [122, 122, 147, 156, 148, 164, 149, 166, 170, 159, 149, 150, 151, 160, 169],
};
const NCOL = 15;
const INTESTAZIONI = ["Ultimo Stato", "Stato Succ.", "Codice Articolo", "Quantità ordinaria", "UM Acq.", "Costo Unitario",
  "Costo Totale", "Descrizione 1", "Descrizione 2", "Progetto", "Voce Costo 1", "Data rich.", "Data CoGe",
  "DescrizioneProgetto", " ORE Smart working"];
const RIGHE_VUOTE = 3; // righe vuote tra l'ultimo giorno e TRASF./RIMBORSI (Giulio: "giusto 3 o 4")
// Larghezze delle colonne A…O in caratteri: più strette del modello (Giulio), quanto basta per intestazioni e valori
const LARGHEZZE = [12.5, 11.5, 15.5, 18.5, 9, 14.5, 13, 22.5, 13.5, 20.5, 12.5, 10.5, 11, 28, 19.5];
const XF_NORMALE = 15; // formato di cella predefinito (senza colori)

/* ---------- Byte ---------- */
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
class Buf {
  constructor() { this.parti = []; this.n = 0; }
  add(u8) { this.parti.push(u8); this.n += u8.length; return this; }
  bytes() { const o = new Uint8Array(this.n); let p = 0; for (const x of this.parti) { o.set(x, p); p += x.length; } return o; }
}
function dati(fn, len) { const u = new Uint8Array(len); fn(new DataView(u.buffer)); return u; }
function rec(tipo, corpo) {
  const u = new Uint8Array(4 + corpo.length);
  const v = new DataView(u.buffer);
  v.setUint16(0, tipo, true); v.setUint16(2, corpo.length, true);
  u.set(corpo, 4);
  return u;
}
const utf16 = (s) => { const u = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { u[2 * i] = s.charCodeAt(i) & 255; u[2 * i + 1] = s.charCodeAt(i) >> 8; } return u; };

/* ---------- Celle ---------- */
function cellaTesto(r, c, xf, isst) { return rec(0xFD, dati((v) => { v.setUint16(0, r, true); v.setUint16(2, c, true); v.setUint16(4, xf, true); v.setUint32(6, isst, true); }, 10)); }
function cellaNumero(r, c, xf, n) { return rec(0x203, dati((v) => { v.setUint16(0, r, true); v.setUint16(2, c, true); v.setUint16(4, xf, true); v.setFloat64(6, n, true); }, 14)); }
function cellaVuota(r, c, xf) { return rec(0x201, dati((v) => { v.setUint16(0, r, true); v.setUint16(2, c, true); v.setUint16(4, xf, true); }, 6)); }
// =ROUND(D{r}*F{r},2): ptgRefV D, ptgRefV F, ptgMul, ptgInt 2, ptgFuncV ROUND (27). Risultato 0, ricalcolata all'apertura.
function cellaCostoTotale(r, c, xf) {
  const rgce = dati((v) => {
    v.setUint8(0, 0x44); v.setUint16(1, r, true); v.setUint16(3, 3 | 0xC000, true);
    v.setUint8(5, 0x44); v.setUint16(6, r, true); v.setUint16(8, 5 | 0xC000, true);
    v.setUint8(10, 0x05);
    v.setUint8(11, 0x1E); v.setUint16(12, 2, true);
    v.setUint8(14, 0x41); v.setUint16(15, 27, true);
  }, 17);
  const corpo = dati((v) => {
    v.setUint16(0, r, true); v.setUint16(2, c, true); v.setUint16(4, xf, true);
    v.setFloat64(6, 0, true);
    v.setUint16(14, 0, true); // come nel modello (il ricalcolo lo chiede FORCEFULLCALC)
    v.setUint32(16, 0, true);
    v.setUint16(20, rgce.length, true);
  }, 22 + rgce.length);
  corpo.set(rgce, 22);
  return rec(0x06, corpo);
}
// Giorni dal 30/12/1899 (date di Excel)
const seriale = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5); };

/* ---------- SST (testi condivisi), con CONTINUE oltre 8224 byte ---------- */
function sst(testi, totale, base) {
  const MAX = 8224;
  const recs = [], segni = []; // segni: [record, posizione nel corpo] di un testo ogni 8 (per EXTSST)
  let cur = [dati((v) => { v.setUint32(0, totale, true); v.setUint32(4, testi.length, true); }, 8)], len = 8;
  const chiudi = () => { const b = new Buf(); cur.forEach((x) => b.add(x)); recs.push(b.bytes()); cur = []; len = 0; };
  for (const [i, s] of testi.entries()) {
    // intestazione (3 byte) mai spezzata: se non ci sta con almeno un carattere, nuovo record
    if (len + 3 + 2 > MAX) chiudi();
    if (i % 8 === 0) segni.push([recs.length, len]);
    cur.push(dati((v) => { v.setUint16(0, s.length, true); v.setUint8(2, 1); }, 3)); len += 3;
    let resto = utf16(s);
    while (resto.length) {
      const spazio = (MAX - len) & ~1;
      if (spazio <= 0) { chiudi(); cur.push(Uint8Array.of(1)); len = 1; continue; }
      const pezzo = resto.subarray(0, spazio);
      cur.push(pezzo); len += pezzo.length; resto = resto.subarray(pezzo.length);
      if (resto.length) { chiudi(); cur.push(Uint8Array.of(1)); len = 1; }
    }
  }
  if (cur.length) chiudi();
  const out = new Buf(), inizi = [];
  recs.forEach((c, i) => { inizi.push(base + out.n); out.add(rec(i ? 0x3C : 0xFC, c)); });
  // EXTSST: per un testo ogni 8, posizione nello stream e nel record
  out.add(rec(0xFF, dati((v) => {
    v.setUint16(0, 8, true);
    segni.forEach(([r, p], k) => { v.setUint32(2 + 8 * k, inizi[r] + 4 + p, true); v.setUint16(6 + 8 * k, 4 + p, true); });
  }, 2 + segni.length * 8)));
  return out.bytes();
}

/* ---------- Foglio ---------- */
/**
 * Crea il file .xls. nome: "Cognome Nome" per la cella A1; righe: da righeUte().
 * Restituisce Uint8Array.
 */
export function creaUte({ nome, righe }) {
  const testi = [], indice = new Map();
  let usi = 0;
  const T = (s) => { usi++; if (!indice.has(s)) { indice.set(s, testi.length); testi.push(s); } return indice.get(s); };
  const celle = new Buf();
  const altezze = new Map();
  const riga = (r, h, xf, valori) => {
    altezze.set(r, h);
    for (let c = 0; c < NCOL; c++) {
      const val = valori[c];
      if (val === undefined || val === null || val === "") celle.add(cellaVuota(r, c, xf[c]));
      else if (val === "=COSTO") celle.add(cellaCostoTotale(r, c, xf[c]));
      else if (typeof val === "number") celle.add(cellaNumero(r, c, xf[c], val));
      else celle.add(cellaTesto(r, c, xf[c], T(val)));
    }
  };
  const fissi = (quantita, descr1, data, progetto, note, smart) =>
    ["220", "230", "64405", quantita, "PZ", null, "=COSTO", descr1, data, progetto, 3317, null, null, note, smart];

  riga(0, 600, XF.titolo, [nome, null, null, "Ore/numero", null, null, null, null, "Data"]);
  riga(1, 315, XF.testata, INTESTAZIONI);
  let r = 2;
  for (const [i, g] of righe.entries()) {
    // Progetto: codice numerico come numero (come nel modello), altrimenti testo
    const progetto = /^\d{1,15}$/.test(g.commessa.trim()) ? Number(g.commessa.trim()) : g.commessa.trim();
    riga(r++, 300, i ? XF.giorni : XF.giorno, fissi(g.ore, "PREST. PROFESSIONALI", seriale(g.data), progetto, g.note.trim(), g.smart ? g.ore : null));
  }
  for (let i = 1; i < RIGHE_VUOTE; i++) riga(r++, 300, XF.vuota, []);
  riga(r++, 345, XF.stacco, []);
  riga(r++, 345, XF.trasf, fissi(null, "TRASF. ", null, null, null, null));
  riga(r++, 345, XF.rimborsi, fissi(null, "RIMBORSI", null, null, null, null));
  const righeTot = r;

  // ROW prima delle celle (tutte, il foglio è piccolo)
  const righeRec = new Buf();
  for (let i = 0; i < righeTot; i++) {
    righeRec.add(rec(0x208, dati((v) => {
      v.setUint16(0, i, true); v.setUint16(2, 0, true); v.setUint16(4, NCOL, true);
      v.setUint16(6, altezze.get(i) || 300, true);
      v.setUint16(12, 0x0140, true); // fUnsynced (altezza scelta) + bit riservato a 1
      v.setUint16(14, 0x0F, true);   // ixfe (ignorato senza fGhostDirty)
    }, 16)));
  }
  const dimensioni = rec(0x200, dati((v) => { v.setUint32(0, 0, true); v.setUint32(4, righeTot, true); v.setUint16(8, 0, true); v.setUint16(10, NCOL, true); }, 14));

  // COLINFO: larghezze nuove e formato di colonna "normale" (nel modello le colonne avevano i colori,
  // che in Excel proseguivano sotto le ultime righe)
  const colonne = new Buf();
  LARGHEZZE.forEach((w, c) => colonne.add(rec(0x7D, dati((v) => {
    v.setUint16(0, c, true); v.setUint16(2, c, true); v.setUint16(4, Math.round(w * 256), true);
    v.setUint16(6, XF_NORMALE, true); v.setUint16(8, 0x0002, true); // fUserSet
  }, 12))));
  const foglio = new Buf().add(b64(FOGLIO_PRIMA)).add(colonne.bytes()).add(dimensioni).add(righeRec.bytes()).add(celle.bytes()).add(b64(FOGLIO_DOPO)).bytes();
  const prima = b64(GLOBALI_PRIMA);
  const globali = new Buf().add(prima).add(sst(testi, usi, prima.length)).add(b64(GLOBALI_DOPO)).bytes();
  // BOUNDSHEET: posizione del BOF del foglio nello stream
  new DataView(globali.buffer).setUint32(POS_BOUNDSHEET, globali.length, true);
  return cfb(new Buf().add(globali).add(foglio).bytes());
}

/* ---------- Contenitore OLE2 (Compound File) con il solo stream "Workbook" ---------- */
function cfb(stream) {
  const SETTORE = 512, FINE = 0xFFFFFFFE, LIBERO = 0xFFFFFFFF, FATSECT = 0xFFFFFFFD;
  const lungo = Math.max(stream.length, 4096); // ≥ 4096: niente mini-stream
  const nDati = Math.ceil(lungo / SETTORE);
  let nFat = 1;
  while (Math.ceil((nDati + 1 + nFat) / 128) > nFat) nFat++;
  if (nFat > 109) throw new Error("Report troppo grande");
  const nTot = nDati + nFat + 1; // dati, FAT, directory
  const out = new Uint8Array(SETTORE * (1 + nTot));
  const v = new DataView(out.buffer);
  // intestazione
  [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1].forEach((x, i) => (out[i] = x));
  v.setUint16(24, 0x3E, true); v.setUint16(26, 3, true); v.setUint16(28, 0xFFFE, true);
  v.setUint16(30, 9, true); v.setUint16(32, 6, true);
  v.setUint32(44, nFat, true);
  v.setUint32(48, nDati + nFat, true); // primo settore della directory
  v.setUint32(56, 4096, true);
  v.setUint32(60, FINE, true); v.setUint32(64, 0, true);
  v.setUint32(68, FINE, true); v.setUint32(72, 0, true);
  for (let i = 0; i < 109; i++) v.setUint32(76 + 4 * i, i < nFat ? nDati + i : LIBERO, true);
  // dati
  out.set(stream, SETTORE);
  // FAT
  const fat = (i, val) => v.setUint32(SETTORE * (1 + nDati) + 4 * i, val, true);
  for (let i = 0; i < nFat * 128; i++) fat(i, LIBERO);
  for (let i = 0; i < nDati; i++) fat(i, i === nDati - 1 ? FINE : i + 1);
  for (let i = 0; i < nFat; i++) fat(nDati + i, FATSECT);
  fat(nDati + nFat, FINE);
  // directory: Root Entry + Workbook + 2 voci vuote
  const dir = SETTORE * (1 + nDati + nFat);
  const voce = (n, nome, tipo, figlio, inizio, dim) => {
    const o = dir + 128 * n;
    const u = utf16(nome);
    out.set(u, o);
    v.setUint16(o + 64, nome ? u.length + 2 : 0, true);
    v.setUint8(o + 66, tipo); v.setUint8(o + 67, 1);
    v.setUint32(o + 68, LIBERO, true); v.setUint32(o + 72, LIBERO, true); v.setUint32(o + 76, figlio, true);
    v.setUint32(o + 116, inizio, true); v.setUint32(o + 120, dim, true);
  };
  voce(0, "Root Entry", 5, 1, FINE, 0);
  voce(1, "Workbook", 2, LIBERO, 0, lungo);
  for (const n of [2, 3]) { const o = dir + 128 * n; v.setUint32(o + 68, LIBERO, true); v.setUint32(o + 72, LIBERO, true); v.setUint32(o + 76, LIBERO, true); }
  return out;
}
