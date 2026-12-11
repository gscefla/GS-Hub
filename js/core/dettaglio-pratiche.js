// Dettaglio in sola lettura di un rimborso km o di una richiesta, condiviso da Rimborso km, Richieste e Dashboard.
// ctx: { store, clienti (Map per il cliente della commessa), profilo, senzaPdf(el, s) → true se ha gestito lui il riquadro,
//        onPdf(s) dopo che un PDF rigenerato è stato salvato su Drive }

import { esc, flash, annullabile } from "./ui.js";
import { cestinaFile, PERCORSO_FERIE } from "./drive.js";
import { togliFerie, segnaFerie } from "./ferie-timesheet.js";
import { testoCommessa } from "./commesse.js";
import { apriDettaglio, salvataggioDrive, ic } from "./dettaglio.js";
import { caricaFirma, scaricaPdf } from "./firma.js";
import { testoKm, kmDi, dataBreve, testoRiepilogo } from "./rimborso-pdf.js";
import { generaRichiesta, testoRichiesta, nomeFileRichiesta, dataLunga } from "./richiesta-pdf.js";

const ICONA_RIMBORSO = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M5.2 2.5h5.6c.62 0 1.2.33 1.51.87L13.9 6.1c.65.3 1.1.95 1.1 1.7v3.45a.75.75 0 0 1-.75.75h-.75v.75a1.25 1.25 0 0 1-2.5 0V12H5v.75a1.25 1.25 0 0 1-2.5 0V12h-.75a.75.75 0 0 1-.75-.75V7.8c0-.75.45-1.4 1.1-1.7l1.59-2.73A1.75 1.75 0 0 1 5.2 2.5Zm0 1.5a.25.25 0 0 0-.22.13L3.8 6.25h8.4l-1.18-2.12a.25.25 0 0 0-.22-.13Zm-2.45 3.75a.25.25 0 0 0-.25.25v2.5h11V8a.25.25 0 0 0-.25-.25ZM4.25 8.25a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm7.5 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg>';
const ICONA_RICHIESTA = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-1.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm5.657-8.157a.75.75 0 0 1 0 1.061l-1.061 1.06a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734l1.06-1.06a.75.75 0 0 1 1.06 0Zm-9.193 9.193a.75.75 0 0 1 0 1.06l-1.06 1.061a.75.75 0 1 1-1.061-1.06l1.06-1.061a.75.75 0 0 1 1.061 0ZM8 0a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0V.75A.75.75 0 0 1 8 0ZM3 8a.75.75 0 0 1-.75.75H.75a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 3 8Zm13 0a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 16 8Zm-8 5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 8 13Zm3.536-1.464a.75.75 0 0 1 1.06 0l1.061 1.06a.75.75 0 0 1-1.06 1.061l-1.061-1.06a.75.75 0 0 1 0-1.061ZM2.343 2.343a.75.75 0 0 1 1.061 0l1.06 1.06a.751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018l-1.06-1.06a.75.75 0 0 1 0-1.06Z"/></svg>';
const URL_MATRICE = "assets/RICHIESTA_FERIE_ver10_compilabile.pdf";
const fmtEuro = (n) => "€ " + (Number(n) || 0).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Elimina una pratica dello storico, con "Annulla" per qualche secondo. Le ferie approvate escono dal Timesheet;
 * i file su Drive (cartella del rimborso o PDF della richiesta) vanno nel cestino solo allo scadere dell'Annulla.
 * tolto() / rimesso() aggiornano la pagina che la mostra.
 */
export async function eliminaPratica(store, tipo, voce, { tolto, rimesso } = {}) {
  const rimborso = tipo === "rimborsi";
  try {
    const tolti = !rimborso && voce.tipo === "ferie" && voce.stato === "approvata" ? await togliFerie(store, voce) : 0;
    await store.remove(tipo, voce.id);
    tolto?.();
    const suDrive = rimborso ? voce.drive?.driveId || voce.pdf?.driveId : voce.pdf?.driveId;
    const msg = (rimborso ? "Rimborso eliminato dallo storico." : "Richiesta eliminata.")
      + (tolti ? ` Tolt${tolti === 1 ? "o" : "i"} ${tolti === 1 ? "1 giorno" : tolti + " giorni"} di ferie dal Timesheet.` : "")
      + (suDrive ? (rimborso ? " PDF e ricevute vanno nel cestino di Drive." : " Il PDF va nel cestino di Drive.") : "");
    annullabile(msg, async () => {
      const { id, ...dati } = voce;
      await store.set(tipo, id, dati);
      if (tolti) await segnaFerie(store, voce); // rimette anche i giorni di ferie
      rimesso?.();
    }, { definitivo: suDrive ? async () => {
      const t = store.driveTokenSalvato?.();
      const cosa = rimborso ? "PDF e ricevute" : "Il PDF";
      try { if (!t) throw new Error("accesso scaduto"); await cestinaFile(t, suDrive); flash(`${cosa} ${rimborso ? "spostati" : "spostato"} nel cestino di Drive.`, "info", 2500); }
      catch { flash(`${cosa} ${rimborso ? "restano" : "resta"} nel tuo Drive (GS Hub / Richieste / ${rimborso ? "Rimborso km" : "Ferie e Permessi"}).`, "info", 3500); }
    } : undefined });
    return true;
  } catch (err) {
    console.error(err);
    flash("Non riesco a eliminarla: " + err.message, "error");
    return false;
  }
}

/**
 * Nome del PDF numerato: _1 per la prima pratica con quel nome, _2, _3… per le successive (es. due richieste
 * per lo stesso giorno), così su Drive e nei download i file restano distinti. I nomi già nello storico
 * (anche quelli vecchi senza numero, che valgono come _1) non vengono riusati.
 */
export function nomeUnico(nome, storico) {
  const usati = new Set(storico.flatMap((s) => [s.nomeFile, s.pdf?.nome]).filter(Boolean).map((n) => n.toUpperCase()));
  const base = nome.replace(/\.pdf$/i, "");
  if (usati.has(nome.toUpperCase())) usati.add(`${base}_1.pdf`.toUpperCase());
  for (let i = 1; ; i++) { const n = `${base}_${i}.pdf`; if (!usati.has(n.toUpperCase())) return n; }
}

/** "Ferie 22/12/2026 → 31/12/2026" / "Permesso 03/12/2026" */
export const descrRichiesta = (s) => (s.tipo === "ferie"
  ? `Ferie ${dataLunga(s.ferieDal)}${s.ferieAl && s.ferieAl !== s.ferieDal ? ` → ${dataLunga(s.ferieAl)}` : ""}`
  : `Permesso ${dataLunga(s.giorno)}`);

export function apriRimborso(s, { store, clienti = new Map(), senzaPdf, elimina, tolto, rimesso, onStato }) {
  const date = s.dataFine && s.dataFine !== s.dataIncarico ? `dal ${dataBreve(s.dataIncarico)} al ${dataBreve(s.dataFine)}` : dataBreve(s.dataIncarico);
  const ric = (s.ricevute || []).map((r) => ({ nome: r.nome || "", descr: r.descrizione || "autost.", importo: fmtEuro(r.importo), driveId: r.driveId, url: r.url, tipo: r.tipo }));
  apriDettaglio({
    store, icona: ICONA_RIMBORSO, tipo: "Rimborso km", titolo: [date, s.ditta].filter(Boolean).join(" · "),
    stato: { coll: "rimborsi", voce: s, onStato }, creato: s.creato,
    campi: [
      ["Data trasferta", esc(date)],
      ["Presso la ditta", esc(s.ditta)],
      ["Indirizzo della visita", esc(s.motivo), true],
      ["Commessa", esc(testoCommessa(s.commessa || "", clienti))],
      ["Tipo di prestazione", esc(s.prestazione)],
      ["Km", `${esc(testoKm(...kmDi(s)))} km`],
      ["Auto", esc([s.autoModello, s.autoTarga].filter(Boolean).join(" · "))],
      ["Dipendente", esc(s.nominativo)],
      ["Compilato il", esc(dataBreve(s.dataCompilazione))],
    ],
    pdf: s.pdf || null,
    senzaPdf: (el) => {
      if (senzaPdf?.(el, s)) return;
      el.innerHTML = `<p class="dt-nota">${s.nomeFile ? `<strong>${esc(s.nomeFile)}</strong><br>` : ""}Generato prima che PDF e ricevute venissero salvati su Drive: qui restano solo i dati.</p>`;
    },
    allegati: { titolo: "Ricevute", voci: ric, totale: s.totaleSpese ? fmtEuro(s.totaleSpese) : "" },
    cartella: s.drive || null,
    riepilogo: testoRiepilogo(s, (s.ricevute || []).map((r) => ({ importo: Number(r.importo) || 0, descrizione: r.descrizione }))),
    copia: { href: `#/richieste/km?r=${encodeURIComponent(s.id)}`, label: "Nuovo rimborso con questi dati" },
    elimina: () => (elimina ? elimina(s) : eliminaPratica(store, "rimborsi", s, { tolto, rimesso })),
  });
}

const giorniTs = (s) => (s.tipo === "ferie" && s.stato === "approvata" && s.giorniFerie?.length
  ? (s.giorniFerie.length === 1 ? "1 giorno" : s.giorniFerie.length + " giorni") + " segnati nel Timesheet" : "");

export function apriRichiesta(s, { store, profilo = {}, senzaPdf, onPdf, elimina, tolto, rimesso, onStato }) {
  const ferie = s.tipo === "ferie";
  const opz = { store, profilo, senzaPdf, onPdf, elimina, tolto, rimesso, onStato };
  // ferie approvate o tornate indietro: si riapre il dettaglio per mostrare i giorni del Timesheet aggiornati
  const dopoStato = (prima) => { onStato?.(prima); if (ferie && (prima.stato === "approvata") !== (s.stato === "approvata")) apriRichiesta(s, opz); };
  apriDettaglio({
    store, icona: ICONA_RICHIESTA, tipo: ferie ? "Richiesta ferie" : "Richiesta permesso", titolo: descrRichiesta(s),
    stato: { coll: "richieste", voce: s, onStato: dopoStato }, creato: s.creato,
    campi: ferie ? [
      ["Dal giorno", esc(dataLunga(s.ferieDal))],
      ["Al giorno (compreso)", esc(dataLunga(s.ferieAl || s.ferieDal))],
      ["Timesheet", giorniTs(s) ? `<span class="color-fg-success">${esc(giorniTs(s))}</span>` : "", true],
    ] : [
      ["Giorno", esc(dataLunga(s.giorno))],
      ["Ingresso alle", esc(s.ingresso)],
      ["Uscita alle", esc(s.uscita)],
      ["Assenza", s.assenzaDa || s.assenzaA ? esc(`dalle ${s.assenzaDa || "-"} alle ${s.assenzaA || "-"}`) : ""],
    ].concat([
      ["Motivo", esc(s.motivo), true],
      ["Reparto", esc(s.reparto)],
      ["Richiedente", esc(s.nome)],
      ["Data della richiesta", esc(dataLunga(s.data))],
    ]),
    pdf: s.pdf || null,
    senzaPdf: (el) => {
      if (senzaPdf?.(el, s)) return;
      // richieste di prima del 1.24.0: il PDF si può rifare dagli stessi dati
      el.innerHTML = `<div class="dt-rigenera"><p class="dt-nota">${s.nomeFile ? `<strong>${esc(s.nomeFile)}</strong><br>` : ""}Generata prima che il PDF venisse salvato su Drive. Puoi rifarlo dagli stessi dati.</p>
        <button type="button" class="btn btn-sm">${ic.file}<span>Rigenera PDF</span></button></div>`;
      el.querySelector("button").addEventListener("click", async (e) => {
        const b = e.currentTarget; b.disabled = true;
        store.preparaDrive?.();
        try {
          const firma = await caricaFirma().catch(() => null);
          const bytes = await generaRichiesta(await scaricaPdf(URL_MATRICE), s, firma);
          const nome = s.nomeFile || nomeFileRichiesta(profilo.cognome || String(s.nome).split(" ")[0], s);
          const u = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
          const a = document.createElement("a"); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(u), 60e3);
          let lavoro = { sezione: PERCORSO_FERIE, file: [{ nome, bytes, tipo: "application/pdf" }] };
          el.innerHTML = "";
          salvataggioDrive(el, store, { id: s.id, auto: true, lavoro: () => lavoro,
            fatto: async (res) => {
              const pdf = { ...res.file[0], pagine: 1 };
              await store.update("richieste", s.id, { pdf });
              lavoro = null; s.pdf = pdf; onPdf?.(s);
              return { url: pdf.url, testo: `GS Hub / Richieste / Ferie e Permessi / ${pdf.nome}` };
            } });
        } catch (err) { console.error(err); flash("Non riesco a rigenerare il PDF: " + err.message, "error"); b.disabled = false; }
      });
    },
    allegati: null,
    riepilogo: testoRichiesta(s),
    copia: { href: `#/richieste/ferie?r=${encodeURIComponent(s.id)}`, label: "Nuova richiesta con questi dati" },
    elimina: () => (elimina ? elimina(s) : eliminaPratica(store, "richieste", s, { tolto, rimesso })),
  });
}
