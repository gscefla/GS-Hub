// Generazione del PDF del rimborso km: modulo (2 pagine) compilato + una pagina per ogni ricevuta.
// Usa pdf-lib (MIT, js/vendor). Funziona sia nel browser sia in Node (per i test).
//
// Il modulo vuoto ha dei riquadri gialli (annotazioni FreeText vuote): li togliamo e
// disegniamo al loro posto un riquadro giallo con il testo, "stampato" nella pagina.

const LIB = "../vendor/pdf-lib-1.17.1.esm.min.js";

// Posizioni dei campi in punti PDF [x1, y1, x2, y2], origine in basso a sinistra (A4 595x842).
export const CAMPI = {
  0: {
    dataCompilazione: [324.3, 735.4, 397.9, 753.4],
    nominativo: [282.3, 689.6, 427.9, 707.6],
    dataIncarico: [189.9, 616.1, 292.0, 631.8],
    ditta: [28.5, 586.8, 155.4, 602.6],
    commessa: [109.6, 561.3, 227.5, 577.8],
    km: [230.5, 469.0, 319.8, 484.7],
    firma: [347.6, 85.5, 493.2, 101.3],
    speseDescr: [[57, 302, 118, 319], [57, 283, 119, 301], [57, 264, 119, 282]],
    speseEuro: [[387, 302, 449, 320], [388, 284, 450, 302], [388, 265, 450, 283]],
  },
  1: {
    data: [68.3, 735.4, 141.9, 753.4],
    dipendente: [283.0, 712.1, 385.9, 731.6],
    ditta: [226.0, 582.3, 386.6, 601.8],
    motivo: [160.7, 538.0, 564.5, 558.3],
    dal: [178.7, 333.2, 277.8, 352.7],
    al: [291.3, 333.2, 390.4, 352.7],
    autoModello: [173.4, 238.6, 272.5, 258.1],
    autoTarga: [301.8, 239.4, 400.9, 258.9],
    prestazione: [50, 379.5, 420, 396],      // riga dell'ultima casella ("☐ ____")
    casellaPrestazione: [28.9, 379.2, 33.9, 384.6], // la casella da barrare
  },
};

const pad = (n) => String(n).padStart(2, "0");
/** "2026-11-05" → "05/11/26" */
export function dataBreve(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1].slice(2)}` : "";
}
export const euro = (n) => (Number(n) || 0).toFixed(2);

/** Testo dei km: con andata e ritorno → "240 (120+120)"; con uno solo dei due → "120". */
export function testoKm(andata, ritorno) {
  const a = Number(andata) || 0, r = Number(ritorno) || 0;
  const f = (x) => (Math.round(x * 10) / 10).toString().replace(".", ",");
  if (a && r) return `${f(a + r)} (${f(a)}+${f(r)})`;
  return a || r ? f(a || r) : "";
}

/** Km di un rimborso (gestisce anche quelli salvati con il solo totale, v1.3.0–1.3.1). */
export const kmDi = (d) => (d.kmAndata != null || d.kmRitorno != null
  ? [d.kmAndata, d.kmRitorno]
  : [Number(d.kmTotali) / 2 || "", Number(d.kmTotali) / 2 || ""]);

/** Righe "altre spese" (max 3): dalla terza in poi gli importi si sommano nella terza. */
export function righeSpese(ricevute) {
  const conImporto = ricevute.filter((r) => Number(r.importo) > 0);
  const righe = conImporto.slice(0, 3).map((r) => ({ descr: r.descrizione || "autost.", importo: Number(r.importo) }));
  if (conImporto.length > 3) {
    const resto = conImporto.slice(2).reduce((s, r) => s + Number(r.importo), 0);
    righe[2] = { descr: `${conImporto[2].descrizione || "autost."} (${conImporto.length - 2})`, importo: resto };
  }
  return righe;
}

/** Nome file: COGNOME_RIMBORSO_KM_YYYYMMDD.pdf */
export function nomeFile(cognome, dataIso) {
  const c = String(cognome || "RIMBORSO").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").toUpperCase();
  return `${c}_RIMBORSO_KM_${String(dataIso || "").replace(/-/g, "")}.pdf`;
}

function vuota(a, PDFName) {
  const st = a.lookup(PDFName.of("Subtype"));
  if (!st || st.toString() !== "/FreeText") return false;
  const c = a.lookup(PDFName.of("Contents"));
  const testo = c ? (c.decodeText ? c.decodeText() : c.toString()) : "";
  return testo.replace(/[\s/]/g, "") === ""; // vuota o solo "  /  /  "
}

function togliSegnaposto(page, PDFName) {
  const annots = page.node.Annots();
  if (!annots) return;
  for (let i = annots.size() - 1; i >= 0; i--) if (vuota(annots.lookup(i), PDFName)) annots.remove(i);
}

const fmtEuro = (n) => "€ " + (Number(n) || 0).toFixed(2).replace(".", ",");
const fmtKm = (n) => (Math.round((Number(n) || 0) * 10) / 10).toString().replace(".", ",");

/** Righe del riepilogo (stesso contenuto del riquadro "Riepilogo" della pagina). */
export function righeRiepilogo(d, ricevute = []) {
  const date = d.dataFine && d.dataFine !== d.dataIncarico ? `dal ${dataBreve(d.dataIncarico)} al ${dataBreve(d.dataFine)}` : dataBreve(d.dataIncarico);
  const spese = ricevute.filter((r) => Number(r.importo) > 0);
  const a = Number(d.kmAndata) || 0, r = Number(d.kmRitorno) || 0;
  return { date, dest: [d.ditta, d.motivo].filter(Boolean).join(", "), a, r, km: a + r, spese,
    totale: spese.reduce((t, x) => t + Number(x.importo), 0) };
}

// Contenuto del riepilogo, uguale per lo scontrino nel PDF e per il riquadro "Riepilogo" della pagina.
function vociRiepilogo(d, ricevute) {
  const R = righeRiepilogo(d, ricevute);
  const maiusc = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const v = [];
  v.push({ t: "titolo", s: "RIMBORSO KM" });
  if (d.nominativo) v.push({ t: "centro", s: d.nominativo });
  v.push({ t: "centro", s: `Compilato il ${dataBreve(d.dataCompilazione) || "-"}`, grigio: true });
  v.push({ t: "sep", c: "=" });
  v.push({ t: "kv", k: "DATA", v: R.date || "-" });
  v.push({ t: "blocco", k: "DESTINAZIONE", v: R.dest || "-" });
  if (d.commessa) v.push({ t: "blocco", k: "COMMESSA", v: d.commessa });
  if (d.autoModello || d.autoTarga) v.push({ t: "kv", k: "AUTO", v: [d.autoModello, d.autoTarga].filter(Boolean).join(" ") });
  v.push({ t: "sep", c: "-" });
  if (R.a) v.push({ t: "kv", k: "KM ANDATA", v: fmtKm(R.a) });
  if (R.r) v.push({ t: "kv", k: "KM RITORNO", v: fmtKm(R.r) });
  v.push({ t: "kv", k: "KM TOTALI", v: fmtKm(R.km), bold: true });
  v.push({ t: "sep", c: "-" });
  v.push({ t: "testo", s: "ALTRE SPESE" });
  if (R.spese.length) R.spese.forEach((x) => v.push({ t: "kv", k: "  " + maiusc(String(x.descrizione || "autost.").trim()), v: fmtEuro(x.importo) }));
  else v.push({ t: "testo", s: "  nessuna", grigio: true });
  v.push({ t: "sep", c: "-" });
  v.push({ t: "kv", k: "TOTALE ALTRE SPESE", v: fmtEuro(R.totale), bold: true });
  v.push({ t: "sep", c: "=" });
  v.push({ t: "kv", k: "Pagine allegate", v: `${ricevute.length} ricevut${ricevute.length === 1 ? "a" : "e"}`, grigio: true });
  v.push({ t: "vuota" });
  if (d.nominativo) v.push({ t: "firma", s: d.nominativo });
  return v;
}

export const COLONNE_SCONTRINO = 34;

/** Righe dello scontrino, larghe COLONNE_SCONTRINO caratteri: [{ s, bold, grigio, grande }]. */
export function lineeScontrino(d, ricevute = []) {
  const N = COLONNE_SCONTRINO;
  const righe = [];
  const testo = (s, o = {}) => righe.push({ s, ...o });
  const a_capo = (s, o = {}, rientro = "") => {
    let riga = "";
    for (const parola of String(s).split(/\s+/)) {
      if ((riga + (riga ? " " : "") + parola).length > N && riga) { testo(riga, o); riga = rientro + parola; }
      else riga = riga ? `${riga} ${parola}` : rientro + parola;
      while (riga.length > N) { testo(riga.slice(0, N), o); riga = rientro + riga.slice(N); }
    }
    if (riga) testo(riga, o);
  };
  const centro = (s, o = {}) => testo(" ".repeat(Math.max(0, Math.floor((N - s.length) / 2))) + s, o);
  for (const x of vociRiepilogo(d, ricevute)) {
    const o = { bold: x.bold, grigio: x.grigio };
    if (x.t === "titolo") { centro(x.s, { bold: true, grande: true }); testo(""); }
    else if (x.t === "centro") centro(x.s, o);
    else if (x.t === "sep") testo(x.c.repeat(N), { grigio: x.c === "-" });
    else if (x.t === "vuota") testo("");
    else if (x.t === "firma") testo(x.s, { firma: true });
    else if (x.t === "testo") testo(x.s, o);
    else if (x.t === "blocco") { testo(x.k, o); a_capo(x.v, o, "  "); }
    else if (x.t === "kv") {
      if (x.k.length + x.v.length + 1 > N) { a_capo(x.k, o); testo(x.v.padStart(N), o); }
      else testo(x.k + " ".repeat(N - x.k.length - x.v.length) + x.v, o);
    }
  }
  return righe;
}

/** Stesso riepilogo in testo semplice "Voce: valore", da incollare in una mail. */
export function testoRiepilogo(d, ricevute = []) {
  const out = [];
  let sezione = "";
  for (const x of vociRiepilogo(d, ricevute)) {
    if (x.t === "firma") continue;
    if (x.t === "titolo" || x.t === "centro") out.push(x.s);
    else if (x.t === "sep") { if (out[out.length - 1] !== "") out.push(""); }
    else if (x.t === "testo") { sezione = x.s.trim(); out.push(x.s.trim() === "nessuna" ? "  nessuna" : `${x.s.trim()}:`); }
    else if (x.t === "kv" || x.t === "blocco") out.push(`${x.k.startsWith("  ") ? "  " : ""}${x.k.trim()}: ${x.v}`);
  }
  while (out[out.length - 1] === "") out.pop();
  return out.join("\n");
}

// Ultima pagina: il riepilogo impaginato come uno scontrino (colonna stretta, Courier, tratteggi).
async function paginaScontrino(doc, d, ricevute, { StandardFonts, rgb }, fFirma = null) {
  const f = await doc.embedFont(StandardFonts.Courier);
  const fb = await doc.embedFont(StandardFonts.CourierBold);
  const N = COLONNE_SCONTRINO, size = 10, cw = size * 0.6, lh = 14.5;
  const righe = lineeScontrino(d, ricevute);

  // Impaginazione: scontrino centrato in alto (pagina bianca, si stampa senza sprecare inchiostro), bordi a zig-zag sopra e sotto.
  const [W, H] = [595.28, 841.89];
  const page = doc.addPage([W, H]);
  const pad = 18, larg = N * cw + 2 * pad;
  const altRiga = (r) => (r.grande ? lh + 6 : r.firma ? 30 : lh);
  const alt = righe.reduce((t, r) => t + altRiga(r), 0) + 2 * pad + 8;
  const x0 = (W - larg) / 2, yTop = H - 60;
  const dente = 6, n = Math.round(larg / (dente * 2));
  const passo = larg / n;
  let path = `M 0 ${dente}`;
  for (let i = 0; i < n; i++) path += ` L ${i * passo + passo / 2} 0 L ${(i + 1) * passo} ${dente}`;
  path += ` L ${larg} ${alt - dente}`;
  for (let i = n; i > 0; i--) path += ` L ${(i - 1) * passo + passo / 2} ${alt} L ${(i - 1) * passo} ${alt - dente}`;
  path += " Z";
  // ombra leggera + carta
  page.drawSvgPath(path, { x: x0 + 2, y: yTop - 2, color: rgb(0.88, 0.88, 0.88) });
  page.drawSvgPath(path, { x: x0, y: yTop, color: rgb(1, 1, 1), borderColor: rgb(0.7, 0.7, 0.7), borderWidth: 0.6 });

  let y = yTop - pad - dente - size;
  for (const r of righe) {
    if (r.firma) {
      // firma a mano, centrata, in inchiostro blu (Courier se il carattere non è disponibile)
      const ff = fFirma || f, szF = fFirma ? 16 : size;
      const s = r.s.trim();
      y -= fFirma ? 12 : 0;
      page.drawText(s, { x: x0 + (larg - ff.widthOfTextAtSize(s, szF)) / 2, y, size: szF, font: ff, color: rgb(0.08, 0.16, 0.5) });
      y -= 30 - (fFirma ? 12 : 0);
      continue;
    }
    const sz = r.grande ? 15 : size;
    const s = r.grande ? r.s.trim() : r.s;
    const font = r.bold ? fb : f;
    const x = r.grande ? x0 + (larg - font.widthOfTextAtSize(s, sz)) / 2 : x0 + pad;
    if (s) page.drawText(s, { x, y, size: sz, font, color: r.grigio ? rgb(0.45, 0.45, 0.45) : rgb(0.1, 0.1, 0.1) });
    y -= altRiga(r);
  }
}

/**
 * @param {Uint8Array|ArrayBuffer} modulo  PDF vuoto (2 pagine)
 * @param {object} d  dati: dataCompilazione, nominativo, dataIncarico, dataFine, ditta, commessa, motivo,
 *                    prestazione, kmAndata, kmRitorno, autoModello, autoTarga
 * @param {{bytes, tipo: "png"|"jpg"|"pdf", importo, descrizione}[]} ricevute
 * @returns {Promise<Uint8Array>}
 */
export async function generaRimborso(modulo, d, ricevute = [], lib = null, firma = null) {
  const { PDFDocument, PDFName, StandardFonts, rgb } = lib || (await import(LIB));
  const doc = await PDFDocument.load(modulo);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pagine = doc.getPages();
  const giallo = rgb(1, 0.8, 0);
  const nero = rgb(0, 0, 0);

  // Riquadro giallo + testo; se non sta in una riga va a capo (il riquadro cresce verso il basso).
  const scrivi = (page, [x1, y1, x2, y2], testo, { multiriga = false } = {}) => {
    testo = String(testo ?? "").trim();
    const w = x2 - x1, hRiga = y2 - y1;
    let size = 12, righe = [testo];
    if (testo && font.widthOfTextAtSize(testo, size) > w - 4) {
      if (multiriga) {
        size = 10.5;
        righe = aCapo(testo, w - 4, size);
        if (righe.length > 3) { size = 9; righe = aCapo(testo, w - 4, size); }
      } else {
        while (size > 7 && font.widthOfTextAtSize(testo, size) > w - 4) size -= 0.5;
      }
    }
    const interlinea = size * 1.15;
    const altezza = Math.max(hRiga, righe.length * interlinea + 4);
    const yBasso = y2 - altezza;
    page.drawRectangle({ x: x1, y: yBasso, width: w, height: altezza, color: giallo });
    righe.forEach((r, i) => {
      page.drawText(r, { x: x1 + 2, y: y2 - 2 - size * 0.85 - i * interlinea, size, font, color: nero });
    });
  };
  const aCapo = (testo, larg, size) => {
    const out = []; let riga = "";
    for (const parola of testo.split(/\s+/)) {
      const prova = riga ? `${riga} ${parola}` : parola;
      if (font.widthOfTextAtSize(prova, size) <= larg || !riga) riga = prova;
      else { out.push(riga); riga = parola; }
    }
    if (riga) out.push(riga);
    return out;
  };

  pagine.slice(0, 2).forEach((p) => togliSegnaposto(p, PDFName));

  const [p1, p2] = pagine;
  const c1 = CAMPI[0], c2 = CAMPI[1];
  const dal = dataBreve(d.dataIncarico), al = dataBreve(d.dataFine || d.dataIncarico);
  const comp = dataBreve(d.dataCompilazione);

  scrivi(p1, c1.dataCompilazione, comp);
  scrivi(p1, c1.nominativo, d.nominativo);
  scrivi(p1, c1.dataIncarico, dal);
  scrivi(p1, c1.ditta, d.ditta);
  scrivi(p1, c1.commessa, d.commessa, { multiriga: true });
  scrivi(p1, c1.km, testoKm(...kmDi(d)));
  let fF = null;
  if (firma?.font && firma?.fontkit) {
    // Firma con un carattere che sembra scritto a mano, in inchiostro blu.
    doc.registerFontkit(firma.fontkit);
    fF = await doc.embedFont(firma.font, { subset: firma.subset !== false });
    const [x1, y1, x2, y2] = c1.firma, w = x2 - x1;
    page_firma: {
      // riquadro un po' più alto del normale: le lettere della firma (G, S…) salgono e scendono di più
      p1.drawRectangle({ x: x1, y: y1 - 3, width: w, height: y2 - y1 + 4.5, color: giallo });
      const testo = String(d.nominativo || "").trim();
      if (!testo) break page_firma;
      let size = firma.size || 18;
      while (size > 9 && fF.widthOfTextAtSize(testo, size) > w - 6) size -= 0.5;
      p1.drawText(testo, { x: x1 + 7, y: y1 + (firma.base ?? 3), size, font: fF, color: rgb(0.08, 0.16, 0.5) });
    }
  } else scrivi(p1, c1.firma, d.nominativo);
  righeSpese(ricevute).forEach((r, i) => {
    scrivi(p1, c1.speseDescr[i], r.descr);
    scrivi(p1, c1.speseEuro[i], euro(r.importo));
  });

  scrivi(p2, c2.data, comp);
  scrivi(p2, c2.dipendente, d.nominativo);
  scrivi(p2, c2.ditta, d.ditta);
  scrivi(p2, c2.motivo, d.motivo);
  scrivi(p2, c2.dal, dal);
  scrivi(p2, c2.al, al);
  scrivi(p2, c2.autoModello, d.autoModello);
  scrivi(p2, c2.autoTarga, d.autoTarga);
  if (d.prestazione) {
    scrivi(p2, c2.prestazione, d.prestazione);
    const [x1, y1, x2, y2] = c2.casellaPrestazione; // casella barrata con una X
    p2.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.9, color: nero });
    p2.drawLine({ start: { x: x1, y: y2 }, end: { x: x2, y: y1 }, thickness: 0.9, color: nero });
  }

  // Ricevute: una pagina A4 ciascuna; l'immagine non occupa tutta la pagina (alta al massimo ~17 cm),
  // centrata in orizzontale e in alto: si legge bene e il file resta leggero.
  const [A4w, A4h] = [595.28, 841.89], m = 56, maxH = 480;
  for (const r of ricevute) {
    if (r.tipo === "pdf") {
      const src = await PDFDocument.load(r.bytes, { ignoreEncryption: true });
      const copiate = await doc.copyPages(src, src.getPageIndices());
      copiate.forEach((p) => doc.addPage(p));
      continue;
    }
    const img = r.tipo === "png" ? await doc.embedPng(r.bytes) : await doc.embedJpg(r.bytes);
    const s = Math.min((A4w - 2 * m) / img.width, maxH / img.height);
    const w = img.width * s, h = img.height * s;
    const page = doc.addPage([A4w, A4h]);
    page.drawImage(img, { x: (A4w - w) / 2, y: A4h - m - h, width: w, height: h });
  }

  await paginaScontrino(doc, d, ricevute, { StandardFonts, rgb }, fF);

  doc.setTitle(`Rimborso km ${d.nominativo || ""} ${dal}`.trim());
  doc.setProducer("GS Hub");
  return doc.save();
}
