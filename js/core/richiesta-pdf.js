// Generazione del PDF "Richiesta ferie / modifica orario di lavoro".
// La matrice ha due moduli uguali sulla stessa pagina (campi AcroForm): compiliamo solo quello in alto,
// togliamo tutti i campi, scriviamo i valori nella pagina e copriamo di bianco il modulo in basso.

const LIB = "../vendor/pdf-lib-1.17.1.esm.min.js";

const pad = (n) => String(n).padStart(2, "0");
/** "2026-12-10" → "10/12/2026" */
export function dataLunga(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** Testo semplice del riepilogo (solo sulla pagina, non nel PDF). */
export function testoRichiesta(d) {
  const r = [];
  if (d.nome) r.push(`Richiedente: ${d.nome}`);
  if (d.tipo === "ferie") {
    const al = d.ferieAl && d.ferieAl !== d.ferieDal ? ` al ${dataLunga(d.ferieAl)} compresi` : "";
    r.push(`Richiesta ferie: ${al ? "dal" : "il"} ${dataLunga(d.ferieDal) || "-"}${al}`);
  } else {
    r.push(`Modifica orario di lavoro per il giorno ${dataLunga(d.giorno) || "-"}`);
    if (d.ingresso) r.push(`Ingresso alle ore ${d.ingresso}`);
    if (d.uscita) r.push(`Uscita alle ore ${d.uscita}`);
    if (d.assenzaDa || d.assenzaA) r.push(`Assenza dalle ore ${d.assenzaDa || "-"} alle ore ${d.assenzaA || "-"}`);
  }
  if (d.motivo) r.push(`Motivo: ${d.motivo}`);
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

  // Posizioni dei campi del modulo in alto (rettangoli dei widget), poi via tutti i campi:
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

  testo("REPARTO", d.reparto);
  testo("DATA", dataLunga(d.data));
  testo("NOME", d.nome);
  testo("MOTIVO DELLA RICHIESTA", d.motivo);
  const orario = d.tipo !== "ferie";
  spunta("Check Box1", orario);
  spunta("Check Box5", !orario);
  if (orario) {
    testo("TextField", dataLunga(d.giorno));
    spunta("Check Box2", !!d.ingresso); testo("INGRESSO ALLE ORE", d.ingresso);
    spunta("Check Box3", !!d.uscita); testo("USCITA ALLE ORE", d.uscita);
    spunta("Check Box4", !!(d.assenzaDa || d.assenzaA)); testo("ASSENZA DALLE ORE", d.assenzaDa); testo("ALLE ORE", d.assenzaA);
  } else {
    testo("RICHIESTA FERIE DAL GIORNO_1", dataLunga(d.ferieDal));
    testo("AL GIORNO", dataLunga(d.ferieAl || d.ferieDal));
  }

  // Copre il secondo modulo (metà bassa della pagina), lasciando il piè di pagina.
  page.drawRectangle({ x: 20, y: 34, width: 560, height: 378, color: rgb(1, 1, 1) });

  // Firma del richiedente, scritta a mano sopra la riga.
  const r = rect["FIRMA LEGGIBILE RICHIEDENTE"];
  const nome = String(d.nome || "").trim();
  if (nome && r) {
    let font = helv, size = 12;
    if (firma?.font && firma?.fontkit) {
      doc.registerFontkit(firma.fontkit);
      font = await doc.embedFont(firma.font, { subset: true });
      size = firma.size || 14;
    }
    while (size > 8 && font.widthOfTextAtSize(nome, size) > r.width - 8) size -= 0.5;
    page.drawText(nome, { x: r.x + 6, y: r.y + 5, size, font, color: rgb(0.08, 0.16, 0.5) });
  }

  doc.setTitle(`Richiesta ${orario ? "modifica orario" : "ferie"} ${nome}`.trim());
  doc.setProducer("GS Hub");
  return doc.save();
}
