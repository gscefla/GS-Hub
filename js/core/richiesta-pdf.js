// Generazione del PDF "Richiesta ferie / modifica orario di lavoro".
// La matrice ha due moduli uguali sulla stessa pagina (campi AcroForm): togliamo i campi e scriviamo
// gli stessi valori in entrambe le copie direttamente nella pagina.

const LIB = "../vendor/pdf-lib-1.17.1.esm.min.js";

const pad = (n) => String(n).padStart(2, "0");
/** "2026-12-10" → "10/12/2026" */
export function dataLunga(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

const dataBreve = (iso) => { const l = dataLunga(iso); return l ? l.slice(0, 6) + l.slice(8) : ""; };

/** Testo semplice del riepilogo (solo sulla pagina, non nel PDF), nello stesso formato del Rimborso km. */
export function testoRichiesta(d) {
  const ferie = d.tipo === "ferie";
  const r = [ferie ? "RICHIESTA FERIE" : "MODIFICA ORARIO DI LAVORO"];
  if (d.nome) r.push(d.nome);
  r.push(`Compilato il ${dataBreve(d.data) || "-"}`, "");
  if (d.reparto) r.push(`REPARTO: ${d.reparto}`, "");
  if (ferie) {
    r.push(`DAL: ${dataBreve(d.ferieDal) || "-"}`);
    r.push(`AL: ${dataBreve(d.ferieAl || d.ferieDal) || "-"} (compreso)`);
  } else {
    r.push(`GIORNO: ${dataBreve(d.giorno) || "-"}`);
    if (d.ingresso) r.push(`INGRESSO: ${d.ingresso}`);
    if (d.uscita) r.push(`USCITA: ${d.uscita}`);
    if (d.assenzaDa || d.assenzaA) r.push(`ASSENZA: dalle ${d.assenzaDa || "-"} alle ${d.assenzaA || "-"}`);
  }
  if (d.motivo) r.push("", `MOTIVO: ${d.motivo}`);
  return r.join("\n");
}

/** Nome file: COGNOME_RICHIESTA_FERIE_AAAAMMGG.pdf / COGNOME_MODIFICA_ORARIO_AAAAMMGG.pdf */
export function nomeFileRichiesta(cognome, d) {
  const c = String(cognome || "RICHIESTA").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").toUpperCase();
  const giorno = (d.tipo === "ferie" ? d.ferieDal : d.giorno) || d.data || "";
  return `${c}_${d.tipo === "ferie" ? "RICHIESTA_FERIE" : "MODIFICA_ORARIO"}_${giorno.replace(/-/g, "")}.pdf`;
}

/**
 * @param {Uint8Array} matrice  PDF "RICHIESTA FERIE ver10 compilabile"
 * @param {object} d  reparto, data, nome, tipo ("orario"|"ferie"), giorno, ingresso, uscita, assenzaDa, assenzaA,
 *                    ferieDal, ferieAl, motivo
 * @param {object|null} firma  { fontkit, font, size } per la firma scritta a mano
 */
export async function generaRichiesta(matrice, d, firma = null, lib = null) {
  const { PDFDocument, StandardFonts, rgb } = lib || (await import(LIB));
  const doc = await PDFDocument.load(matrice);
  const form = doc.getForm();
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.getPages()[0];

  // Posizioni dei campi (rettangoli dei widget), poi via tutti i campi:
  // il testo lo scriviamo noi direttamente nella pagina (il modulo non ha un font predefinito).
  const rect = {};
  for (const f of form.getFields()) {
    const w = f.acroField.getWidgets()[0];
    if (w) rect[f.getName()] = w.getRectangle();
  }
  for (const f of form.getFields()) form.removeField(f);

  const nero = rgb(0, 0, 0);
  const testo = (nome, v, size = 10) => {
    const r = rect[nome]; v = String(v ?? "").trim();
    if (!r || !v) return;
    while (size > 6 && helv.widthOfTextAtSize(v, size) > r.width - 4) size -= 0.5;
    page.drawText(v, { x: r.x + 2, y: r.y + Math.max(1, (r.height - size) / 2), size, font: helv, color: nero });
  };
  const spunta = (nome, si) => {
    const r = rect[nome];
    if (!r || !si) return;
    const m = 2.2, x1 = r.x + m, y1 = r.y + m, x2 = r.x + r.width - m, y2 = r.y + r.height - m;
    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 1.1, color: nero });
    page.drawLine({ start: { x: x1, y: y2 }, end: { x: x2, y: y1 }, thickness: 1.1, color: nero });
  };

  // Le due copie del modulo sulla pagina (l'amministrazione le stampa e le distribuisce): stessi dati in entrambe.
  const COPIE = [
    { reparto: "REPARTO", data: "DATA", nome: "NOME", motivo: "MOTIVO DELLA RICHIESTA", cbOrario: "Check Box1", giorno: "TextField",
      cbIngresso: "Check Box2", ingresso: "INGRESSO ALLE ORE", cbUscita: "Check Box3", uscita: "USCITA ALLE ORE",
      cbAssenza: "Check Box4", assenzaDa: "ASSENZA DALLE ORE", assenzaA: "ALLE ORE",
      cbFerie: "Check Box5", ferieDal: "RICHIESTA FERIE DAL GIORNO_1", ferieAl: "AL GIORNO", firma: "FIRMA LEGGIBILE RICHIEDENTE" },
    { reparto: "REPARTO_1", data: "DATA_1", nome: "NOME_2", motivo: "MOTIVO DELLA RICHIESTA_1", cbOrario: "Check Box15", giorno: "TextField_1",
      cbIngresso: "Check Box16", ingresso: "INGRESSO ALLE ORE_2", cbUscita: "Check Box17", uscita: "USCITA ALLE ORE_2",
      cbAssenza: "Check Box18", assenzaDa: "ASSENZA DALLE ORE_1", assenzaA: "ALLE ORE_1",
      cbFerie: "Check Box19", ferieDal: "RICHIESTA FERIE DAL GIORNO_3", ferieAl: "AL GIORNO_1", firma: "FIRMA LEGGIBILE RICHIEDENTE_1" },
  ];
  const orario = d.tipo !== "ferie";
  const nome = String(d.nome || "").trim();
  let fontFirma = helv, sizeFirma = 12;
  if (nome && firma?.font && firma?.fontkit) {
    doc.registerFontkit(firma.fontkit);
    fontFirma = await doc.embedFont(firma.font, { subset: true });
    sizeFirma = firma.size || 14;
  }
  for (const c of COPIE) {
    testo(c.reparto, d.reparto);
    testo(c.data, dataLunga(d.data));
    testo(c.nome, d.nome);
    testo(c.motivo, d.motivo);
    spunta(c.cbOrario, orario);
    spunta(c.cbFerie, !orario);
    if (orario) {
      testo(c.giorno, dataLunga(d.giorno));
      spunta(c.cbIngresso, !!d.ingresso); testo(c.ingresso, d.ingresso);
      spunta(c.cbUscita, !!d.uscita); testo(c.uscita, d.uscita);
      spunta(c.cbAssenza, !!(d.assenzaDa || d.assenzaA)); testo(c.assenzaDa, d.assenzaDa); testo(c.assenzaA, d.assenzaA);
    } else {
      testo(c.ferieDal, dataLunga(d.ferieDal));
      testo(c.ferieAl, dataLunga(d.ferieAl || d.ferieDal));
    }
    // Firma del richiedente, scritta a mano sopra la riga.
    const r = rect[c.firma];
    if (nome && r) {
      let size = sizeFirma;
      while (size > 8 && fontFirma.widthOfTextAtSize(nome, size) > r.width - 8) size -= 0.5;
      page.drawText(nome, { x: r.x + 6, y: r.y + 5, size, font: fontFirma, color: rgb(0.08, 0.16, 0.5) });
    }
  }

  doc.setTitle(`Richiesta ${orario ? "modifica orario" : "ferie"} ${nome}`.trim());
  doc.setProducer("GS Hub");
  return doc.save();
}
