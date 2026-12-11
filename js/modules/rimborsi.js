// Modulo Rimborso km: compila il modulo aziendale (PDF di 2 pagine) e aggiunge una pagina per ogni
// ricevuta Telepass. Il PDF si genera nel browser; PDF e ricevute si salvano poi su Google Drive in
// "GS Hub/Richieste/Rimborso km/<data> <ditta>" (dal 1.24.0) e si rivedono dal dettaglio nello storico.
// Il modulo vuoto (matrice) è in assets/: per aggiornarlo basta sostituire il file e URL_MODULO.
// Dati: users/{uid}/rimborsi/{id} = { dati del modulo, ricevute: [{nome, importo, descrizione, driveId?, url?}],
//        pdf?: {nome, driveId, url, dimensione, pagine}, drive?: {driveId, url} (cartella) }  ← storico

import { h, esc, flash, icons, nuovoId } from "../core/ui.js";
import { PERCORSO_RIMBORSI } from "../core/drive.js";
import { mostraTrovato } from "../core/ricerca.js";
import { parametri } from "../core/navigazione.js";
import { leggiBozza, cancellaBozza, salvataggioBozza, campiForm, riempiForm, chiaveBozza } from "../core/bozze.js";
import { caricaCommesse, caricaClienti, testoCommessa } from "../core/commesse.js";
import { oggiIso } from "./presenze.js";
import { caricaFirma, scaricaPdf } from "../core/firma.js";
import { nomeModuli } from "../core/profilo.js";
import { htmlStato, htmlFiltro, collegaStati, inSospeso, stato, quandoStato } from "../core/pratiche.js";
import { salvataggioDrive, ic as icd } from "../core/dettaglio.js";
import { apriRimborso, eliminaPratica, nomeUnico } from "../core/dettaglio-pratiche.js";
import { generaRimborso, testoKm, kmDi, righeSpese, nomeFile, dataBreve, testoRiepilogo } from "../core/rimborso-pdf.js";

const COLL = "rimborsi";
const URL_MODULO = "assets/ETI_Matrice_pdl_km_rev9.pdf";
const NOME_MODULO = URL_MODULO.split("/").pop();
const MAX_LATO = 1200; // px: le foto/screenshot vengono ridotte e convertite in JPEG (file leggero)
const QUALITA = 0.72;

const ic = {
  car: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M5.2 2.5h5.6c.62 0 1.2.33 1.51.87L13.9 6.1c.65.3 1.1.95 1.1 1.7v3.45a.75.75 0 0 1-.75.75h-.75v.75a1.25 1.25 0 0 1-2.5 0V12H5v.75a1.25 1.25 0 0 1-2.5 0V12h-.75a.75.75 0 0 1-.75-.75V7.8c0-.75.45-1.4 1.1-1.7l1.59-2.73A1.75 1.75 0 0 1 5.2 2.5Zm0 1.5a.25.25 0 0 0-.22.13L3.8 6.25h8.4l-1.18-2.12a.25.25 0 0 0-.22-.13Zm-2.45 3.75a.25.25 0 0 0-.25.25v2.5h11V8a.25.25 0 0 0-.25-.25ZM4.25 8.25a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm7.5 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg>',
  file: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z"/></svg>',
  upload: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14Z"/><path d="M11.78 4.72a.749.749 0 1 1-1.06 1.06L8.75 3.811V9.5a.75.75 0 0 1-1.5 0V3.811L5.28 5.78a.749.749 0 1 1-1.06-1.06l3.25-3.25a.749.749 0 0 1 1.06 0l3.25 3.25Z"/></svg>',
  copy: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/></svg>',
  history: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="m.427 1.927 1.215 1.215a8.002 8.002 0 1 1-1.6 5.685.75.75 0 1 1 1.493-.154 6.5 6.5 0 1 0 1.18-4.458l1.358 1.358A.25.25 0 0 1 3.896 6H.25A.25.25 0 0 1 0 5.75V2.104a.25.25 0 0 1 .427-.177ZM7.75 4a.75.75 0 0 1 .75.75v2.992l2.028.812a.75.75 0 0 1-.557 1.392l-2.5-1A.751.751 0 0 1 7 8.25v-3.5A.75.75 0 0 1 7.75 4Z"/></svg>',
};

const fmtEuro = (n) => "€ " + (Number(n) || 0).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (s) => { const n = Number(String(s ?? "").replace(",", ".").trim()); return Number.isFinite(n) ? n : 0; };


// Immagine qualsiasi (PNG, JPEG, HEIC su Safari…) → JPEG ridotto, così il PDF resta leggero.
async function immagineInJpeg(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const s = Math.min(1, MAX_LATO / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", QUALITA));
    return new Uint8Array(await blob.arrayBuffer());
  } finally { URL.revokeObjectURL(url); }
}

export default {
  id: "rimborsi",
  title: "Rimborso km",
  icon: ic.car,

  async render(root, { store, profilo, params }) {
    const [storico, elencoCommesse, clienti] = await Promise.all([
      store.list(COLL).catch(() => []),
      caricaCommesse(store).catch(() => []),
      caricaClienti(store),
    ]);
    storico.sort((a, b) => String(b.creato || "").localeCompare(String(a.creato || "")));

    const nominativo = nomeModuli(profilo);
    const base = { dataCompilazione: oggiIso(), dataIncarico: oggiIso(), dataFine: "", ditta: "", commessa: "", motivo: "",
      prestazione: "", kmAndata: "", kmRitorno: "", autoModello: "", autoTarga: "", nominativo };
    const daStorico = params.get("r") ? storico.find((s) => s.id === params.get("r")) : null;
    const dati = daStorico ? { ...base, ...daStorico, dataCompilazione: oggiIso(), nominativo: base.nominativo || daStorico.nominativo } : base;

    let ricevute = []; // { id, nome, tipo, bytes, anteprima, importo, descrizione }
    let risultato = null; // { blob, nome, url }
    const inAttesa = new Map(); // id → { sezione, sottocartella, file, pagine }
    const unici = (k) => [...new Set(storico.map((s) => s[k]).filter(Boolean))];

    root.appendChild(h(`
      <div class="layout layout-right rimborsi">
        <section class="stack">
          <form id="rk-form" class="Box" autocomplete="off">
            <button class="btn btn-sm btn-invisible rk-svuota" type="button" id="rk-svuota" title="Svuota tutti i campi e togli le ricevute">${icd.svuota}<span>Svuota campi</span></button>
            <div class="Box-body rk-griglia">
              <div class="form-group"><label for="rk-data">Data trasferta</label>
                <input class="form-control" type="date" id="rk-data" name="dataIncarico" value="${esc(dati.dataIncarico)}" required></div>
              <div class="form-group"><label for="rk-fine">Fino al <span class="text-muted text-small">(se più giorni)</span></label>
                <input class="form-control" type="date" id="rk-fine" name="dataFine" value="${esc(dati.dataFine)}"></div>
              <div class="form-group"><label for="rk-ditta">Presso la ditta</label>
                <input class="form-control" id="rk-ditta" name="ditta" list="rk-elenco-ditte" value="${esc(dati.ditta)}" placeholder="es. Cefla Imola" required></div>
              <div class="form-group"><label for="rk-commessa">Commessa</label>
                <input class="form-control" id="rk-commessa" name="commessa" data-commessa="rk-elenco-commesse" autocomplete="off" value="${esc(dati.commessa)}" placeholder="Codice" required></div>
              <div class="form-group rk-largo"><label for="rk-motivo">Indirizzo della visita</label>
                <input class="form-control" id="rk-motivo" name="motivo" value="${esc(dati.motivo)}" placeholder="es. Via Selice Provinciale 23/a, Imola"></div>
              <div class="form-group rk-largo"><label for="rk-prest">Tipo di prestazione</label>
                <input class="form-control" id="rk-prest" name="prestazione" value="${esc(dati.prestazione)}" placeholder="es. training su prodotti">
                <span class="note">Nel modulo viene barrata l'ultima casella con questo testo.</span></div>
              <div class="form-group"><label for="rk-km">Km andata</label>
                <input class="form-control" type="number" inputmode="decimal" min="0" step="0.1" id="rk-km" name="kmAndata" value="${esc(kmDi(dati)[0])}"></div>
              <div class="form-group"><label for="rk-km-rit">Km ritorno</label>
                <input class="form-control" type="number" inputmode="decimal" min="0" step="0.1" id="rk-km-rit" name="kmRitorno" value="${esc(kmDi(dati)[1])}"></div>
              <div class="form-group rk-largo"><label>Nel modulo</label>
                <div class="rk-anteprima-km" id="rk-km-testo">—</div></div>
              <div class="form-group"><label for="rk-auto">Auto</label>
                <input class="form-control" id="rk-auto" name="autoModello" list="rk-elenco-auto" value="${esc(dati.autoModello)}" placeholder="es. Ford Fiesta" required></div>
              <div class="form-group"><label for="rk-targa">Targa</label>
                <input class="form-control" id="rk-targa" name="autoTarga" list="rk-elenco-targhe" value="${esc(dati.autoTarga)}" style="text-transform:uppercase" required></div>
              <div class="form-group"><label for="rk-comp">Data di compilazione</label>
                <input class="form-control" type="date" id="rk-comp" name="dataCompilazione" value="${esc(dati.dataCompilazione)}" required></div>
              <div class="form-group"><label for="rk-nome">Dipendente</label>
                <input class="form-control" id="rk-nome" name="nominativo" value="${esc(dati.nominativo)}" placeholder="Cognome Nome" required></div>
            </div>
          </form>

          <div class="Box">
            <div class="Box-header"><span class="Box-title">${ic.file} Ricevute Telepass e altre spese</span><span class="spacer"></span>
              <label class="btn btn-sm">${ic.upload}<span>Aggiungi</span>
                <input type="file" id="rk-file" accept="image/*,application/pdf" multiple hidden></label></div>
            <div id="rk-ricevute"></div>
          </div>

          <div class="Box rk-genera">
            <div class="Box-row rk-sintesi">
              <div class="row"><strong class="text-small">Riepilogo</strong><span class="spacer"></span>
                <button class="btn btn-sm" type="button" id="rk-copia">${ic.copy}<span>Copia</span></button></div>
              <pre class="rq-testo" id="rk-sintesi-testo"></pre>
            </div>
            <div class="Box-body row">
              <button class="btn btn-primary" id="rk-genera" type="button">${ic.file}<span>Genera PDF</span></button>
              <div class="rk-genera-info">
                <span class="text-small text-muted" id="rk-riepilogo"></span>
                <span class="text-small text-muted rk-matrice">${ic.file}Generato partendo da <strong>${esc(NOME_MODULO)}</strong></span>
              </div>
            </div>
            <div id="rk-risultato"></div>
          </div>
        </section>

        <aside class="stack">
          <div class="Box">
            <div class="Box-header"><span class="Box-title">${ic.history} Rimborsi generati</span></div>
            <div id="rk-storico"></div>
          </div>
        </aside>
      </div>
      `));
    root.appendChild(h(`<div>
      <datalist id="rk-elenco-commesse">${elencoCommesse.map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      <datalist id="rk-elenco-ditte">${unici("ditta").map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      <datalist id="rk-elenco-auto">${unici("autoModello").map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      <datalist id="rk-elenco-targhe">${unici("autoTarga").map((c) => `<option value="${esc(c)}">`).join("")}</datalist></div>`));

    const form = root.querySelector("#rk-form");
    const $ = (s) => root.querySelector(s);

    // Bozza: il modulo compilato a metà (ricevute comprese) resta sul dispositivo finché non generi il PDF
    // o premi "Svuota campi" (core/bozze.js). Si salva solo quando scrivi, non all'apertura.
    const chiave = chiaveBozza(store, "rimborso-km");
    const bozza = salvataggioBozza(chiave, () => ({ campi: campiForm(form), ricevute: ricevute.map(({ anteprima, ...r }) => r) }));
    const scarta = () => { bozza.annulla(); cancellaBozza(chiave); };
    const suModulo = (e) => e.target.closest?.("#rk-form, #rk-ricevute") && !e.target.closest(".pr-stato");
    root.addEventListener("input", (e) => { if (suModulo(e)) bozza.salva(); });
    root.addEventListener("change", (e) => { if (suModulo(e)) bozza.salva(); });

    const leggi = () => {
      const f = form.elements;
      return {
        dataIncarico: f.dataIncarico.value, dataFine: f.dataFine.value, ditta: f.ditta.value.trim(),
        commessa: f.commessa.value.trim(), motivo: f.motivo.value.trim(), prestazione: f.prestazione.value.trim(),
        kmAndata: numero(f.kmAndata.value), kmRitorno: numero(f.kmRitorno.value), autoModello: f.autoModello.value.trim(),
        autoTarga: f.autoTarga.value.trim().toUpperCase(), dataCompilazione: f.dataCompilazione.value,
        nominativo: f.nominativo.value.trim(),
      };
    };

    // ---- Km e commessa ----
    const aggiornaKm = () => { $("#rk-km-testo").textContent = testoKm(numero(form.elements.kmAndata.value), numero(form.elements.kmRitorno.value)) || "—"; };
    // (il campo "Altre spese" sta nel riquadro ricevute ma appartiene al form: ascolto sulla radice)
    root.addEventListener("input", (e) => { if (e.target.form === form) { aggiornaKm(); aggiornaStato(); } });

    // ---- Ricevute ----
    const renderRicevute = () => {
      const box = $("#rk-ricevute");
      if (!ricevute.length) {
        box.innerHTML = `<div class="rk-vuoto">
          <p class="text-muted">Aggiungi gli screenshot o i PDF delle ricevute Telepass: ognuna diventa una pagina del PDF.</p>
          <label class="btn">${ic.upload}<span>Scegli ricevute</span><input type="file" class="rk-file2" accept="image/*,application/pdf" multiple hidden></label></div>`;
        return;
      }
      const totale = ricevute.reduce((s, r) => s + numero(r.importo), 0);
      box.innerHTML = ricevute.map((r, i) => `
        <div class="Box-row rk-ricevuta" data-id="${r.id}">
          <span class="rk-num">${i + 3}</span>
          ${r.anteprima ? `<img class="rk-thumb" src="${r.anteprima}" alt="">` : `<span class="rk-thumb rk-thumb-pdf">${ic.file}<small>PDF</small></span>`}
          <div class="rk-ric-campi">
            <div class="text-small text-truncate" title="${esc(r.nome)}">${esc(r.nome)}</div>
            <div class="row">
              <input class="form-control form-control-sm rk-descr" value="${esc(r.descrizione)}" placeholder="autost." aria-label="Descrizione (altre spese)" title="Testo nella riga «altre spese» del modulo">
              <span class="rk-euro">€</span><input class="form-control form-control-sm rk-importo" inputmode="decimal" value="${esc(r.importo)}" placeholder="0,00" aria-label="Importo" style="width:80px">
            </div>
          </div>
          <span class="spacer"></span>
          <button class="btn btn-sm btn-invisible btn-danger rk-togli" type="button" title="Togli">${ic.trash}</button>
        </div>`).join("") + `
        <div class="Box-row rk-totale"><span class="text-muted">Totale altre spese</span><span class="spacer"></span><strong>${fmtEuro(totale)}</strong></div>`;
    };
    const aggiungi = async (files) => {
      for (const file of files) {
        const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
        try {
          const bytes = pdf ? new Uint8Array(await file.arrayBuffer()) : await immagineInJpeg(file);
          ricevute.push({ id: nuovoId(), nome: file.name, tipo: pdf ? "pdf" : "jpg", bytes,
            anteprima: pdf ? "" : URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" })), importo: "", descrizione: "autost." });
        } catch (err) { console.error(err); flash(`Non riesco a leggere ${file.name}.`, "error"); }
      }
      renderRicevute(); aggiornaStato(); bozza.salva();
      root.querySelector(".rk-ricevuta:last-of-type .rk-importo")?.focus();
    };
    root.addEventListener("change", (e) => {
      if ((e.target.id === "rk-file" || e.target.classList.contains("rk-file2")) && e.target.files.length) {
        aggiungi([...e.target.files]); e.target.value = "";
      }
    });
    $("#rk-ricevute").addEventListener("input", (e) => {
      const r = ricevute.find((x) => x.id === e.target.closest(".rk-ricevuta")?.dataset.id);
      if (!r) return;
      if (e.target.classList.contains("rk-importo")) r.importo = e.target.value;
      if (e.target.classList.contains("rk-descr")) { r.descrizione = e.target.value; aggiornaSintesi(); return; }
      const totale = ricevute.reduce((s, x) => s + numero(x.importo), 0);
      root.querySelector(".rk-totale strong").textContent = fmtEuro(totale);
      aggiornaStato();
    });
    $("#rk-ricevute").addEventListener("click", (e) => {
      const b = e.target.closest(".rk-togli");
      if (!b) return;
      const id = b.closest(".rk-ricevuta").dataset.id;
      const r = ricevute.find((x) => x.id === id);
      if (r?.anteprima) URL.revokeObjectURL(r.anteprima);
      ricevute = ricevute.filter((x) => x.id !== id);
      renderRicevute(); aggiornaStato(); bozza.salva();
    });

    // ---- Riepilogo e generazione ----
    // Riepilogo in testo semplice copiabile (stessi dati dello scontrino in fondo al PDF).
    const ricevuteRiepilogo = () => ricevute.map((r) => ({ importo: numero(r.importo), descrizione: r.descrizione }));
    const testoSintesi = () => testoRiepilogo(leggi(), ricevuteRiepilogo());
    const aggiornaSintesi = () => { $("#rk-sintesi-testo").textContent = testoSintesi(); };
    $("#rk-copia").addEventListener("click", async () => {
      const b = $("#rk-copia");
      try {
        await navigator.clipboard.writeText(testoSintesi());
        b.innerHTML = `${ic.check}<span>Copiato</span>`;
        setTimeout(() => { b.innerHTML = `${ic.copy}<span>Copia</span>`; }, 1800);
      } catch { flash("Non riesco a copiare: seleziona il testo e copialo a mano.", "error"); }
    });

    const aggiornaStato = () => {
      aggiornaSintesi();
      const pagine = 3 + ricevute.length;
      const totale = ricevute.reduce((s, r) => s + numero(r.importo), 0);
      $("#rk-riepilogo").textContent =
        `${pagine} pagine: modulo + ${ricevute.length} ${ricevute.length === 1 ? "ricevuta" : "ricevute"} + riepilogo${totale ? ` · altre spese ${fmtEuro(totale)}` : ""}`;
      if (risultato) { URL.revokeObjectURL(risultato.url); risultato = null; $("#rk-risultato").innerHTML = ""; }
    };

    // "Svuota campi": campi e ricevute tornano come in un rimborso nuovo (nome dal profilo); un PDF appena generato resta sotto.
    const svuota = () => {
      const v = { ...base, dataCompilazione: oggiIso(), dataIncarico: oggiIso() };
      for (const k of ["dataIncarico", "dataFine", "ditta", "commessa", "motivo", "prestazione", "kmAndata", "kmRitorno", "autoModello", "autoTarga", "dataCompilazione", "nominativo"])
        form.elements[k].value = v[k] ?? "";
      ricevute.forEach((r) => r.anteprima && URL.revokeObjectURL(r.anteprima));
      ricevute = [];
      renderRicevute(); aggiornaKm();
      // aggiornaStato() toglierebbe il PDF appena generato: lo si tiene da parte
      const r = risultato; risultato = null;
      form.elements.commessa.dispatchEvent(new Event("input", { bubbles: true })); // toglie il cliente accanto al codice
      aggiornaStato(); risultato = r;
      if (/[?&]r=/.test(location.hash)) history.replaceState(history.state, "", "#/richieste/km");
      scarta();
    };
    $("#rk-svuota").addEventListener("click", () => { svuota(); form.elements.ditta.focus({ preventScroll: true }); });

    $("#rk-genera").addEventListener("click", async () => {
      if (!form.reportValidity()) return;
      const d = leggi();
      if (!d.kmAndata && !d.kmRitorno) { flash("Inserisci i km di andata, di ritorno o entrambi.", "error"); form.elements.kmAndata.focus(); return; }
      const btn = $("#rk-genera");
      store.preparaDrive?.(); // rinnova l'accesso a Drive finché il clic vale per aprire il popup
      btn.disabled = true; btn.querySelector("span").textContent = "Genero…";
      try {
        const rics = ricevute.map((r) => ({ bytes: r.bytes, tipo: r.tipo, importo: numero(r.importo), descrizione: r.descrizione.trim() || "autost." }));
        const f = await caricaFirma().catch((e) => { console.warn("Firma in stampatello:", e); return null; });
        const bytes = await generaRimborso(await scaricaPdf(URL_MODULO), d, rics, null, f);
        const nome = nomeUnico(nomeFile(profilo.cognome || d.nominativo.split(" ")[0], d.dataIncarico), storico);
        const blob = new Blob([bytes], { type: "application/pdf" });
        aggiornaStato(); // azzera il risultato precedente
        risultato = { blob, nome, url: URL.createObjectURL(blob) };
        scarta(); // PDF generato: la bozza non serve più (il modulo resta compilato sulla pagina)
        $("#rk-risultato").innerHTML = `
          <div class="Box-row rk-pronto">
            <div class="rk-pronto-file">${ic.file}<div><strong>${esc(nome)}</strong>
              <div class="text-small text-muted">${3 + rics.length} pagine · ${Math.max(1, Math.round(blob.size / 1024))} KB</div></div></div>
            <div class="row">
              <a class="btn btn-primary" href="${risultato.url}" download="${esc(nome)}">${icons.download}<span>Scarica</span></a>
            </div>
          </div>`;

        // Storico (dati e importi) e poi PDF + ricevute su Drive
        const voce = { ...d, ricevute: rics.map((r, i) => ({ nome: ricevute[i].nome, importo: r.importo, descrizione: r.descrizione })),
          totaleSpese: righeSpese(rics).reduce((s, r) => s + r.importo, 0), nomeFile: nome, creato: new Date().toISOString(), stato: "dainviare" };
        const id = nuovoId();
        const file = [{ nome, bytes, tipo: "application/pdf" }, ...rics.map((r, i) => ({
          nome: nomeRicevuta(nome, i, r.tipo), bytes: r.bytes, tipo: r.tipo === "pdf" ? "application/pdf" : "image/jpeg" }))];
        const pagine = 3 + rics.length;
        $("#rk-risultato").appendChild(h(`<div class="Box-row" id="rk-drive"></div>`));
        store.set(COLL, id, voce).then(() => {
          storico.unshift({ id, ...voce }); renderStorico();
          inAttesa.set(id, { sezione: PERCORSO_RIMBORSI, sottocartella: nome.replace(/\.pdf$/i, ""), file, pagine });
          collegaDrive($("#rk-drive") || document.createElement("div"), id, true);
        }).catch((e) => { console.warn("Storico non salvato", e); $("#rk-drive")?.remove(); });
      } catch (err) {
        console.error(err);
        flash("Errore nella generazione del PDF: " + err.message, "error", 6000);
      } finally {
        btn.disabled = false; btn.querySelector("span").textContent = "Genera PDF";
      }
    });

    // ---- Salvataggio su Drive (PDF + ricevute) ----
    // inAttesa: file generati in questa visita della pagina e non ancora su Drive (persi se si cambia pagina)
    // Su Drive: cartella con lo stesso nome del PDF, ricevute SIVIERO_RIMBORSO_KM_20261204_1_RICEVUTA_1.jpg, …
    const nomeRicevuta = (pdf, i, tipo) => `${pdf.replace(/\.pdf$/i, "")}_RICEVUTA_${i + 1}.${tipo === "pdf" ? "pdf" : "jpg"}`;
    const collegaDrive = (el, id, auto) => salvataggioDrive(el, store, { id, auto,
      lavoro: () => inAttesa.get(id) || null,
      fatto: async (res) => {
        const l = inAttesa.get(id), voce = storico.find((s) => s.id === id);
        const [p, ...ric] = res.file;
        const agg = { pdf: { ...p, pagine: l.pagine }, drive: res.cartella,
          ricevute: (voce?.ricevute || []).map((r, i) => ({ ...r, ...(ric[i] ? { driveId: ric[i].driveId, url: ric[i].url, tipo: ric[i].tipo } : {}) })) };
        await store.update(COLL, id, agg);
        inAttesa.delete(id);
        if (voce) Object.assign(voce, agg);
        return { url: res.cartella?.url || p.url, testo: `GS Hub / Richieste / Rimborso km / ${l.sottocartella}` };
      } });


    // ---- Dettaglio in sola lettura (core/dettaglio-pratiche.js) ----
    // Eliminazione (dalla lista o dal dettaglio), con "Annulla"
    const elimina = (voce) => {
      let pos = -1;
      return eliminaPratica(store, COLL, voce, {
        tolto: () => { pos = storico.indexOf(voce); if (pos >= 0) storico.splice(pos, 1); inAttesa.delete(voce.id); renderStorico(); },
        rimesso: () => { storico.splice(Math.min(Math.max(pos, 0), storico.length), 0, voce); renderStorico(); },
      });
    };
    const apri = (s) => apriRimborso(s, { store, clienti, elimina, onStato: () => renderStorico(),
      senzaPdf: (el) => { if (!inAttesa.has(s.id)) return false; collegaDrive(el, s.id, false); return true; } });

    // ---- Storico ----
    // ?filtro=sospeso (dai contatori della Dashboard): lo storico parte filtrato; il parametro poi si toglie
    let filtro = params.get("filtro") === "sospeso" ? "sospeso" : "tutte";
    const renderStorico = () => {
      const voci = filtro === "sospeso" ? storico.filter((s) => inSospeso("rimborsi", s)) : storico;
      $("#rk-storico").innerHTML = (storico.length ? htmlFiltro("rimborsi", storico, filtro) : "") + (voci.length
        ? voci.map((s) => `
          <div class="Box-row rk-storico-voce" data-id="${esc(s.id)}">
            <div class="pr-info">
              <button type="button" class="rk-storico-link" title="Vedi i dettagli">
                <span class="row"><strong>${esc(dataBreve(s.dataIncarico))}</strong><span class="text-truncate">${esc(s.ditta || "")}</span></span>
                <span class="text-small text-muted text-truncate">${esc(testoKm(...kmDi(s)))} km${s.totaleSpese ? ` · ${fmtEuro(s.totaleSpese)}` : ""} · ${esc(testoCommessa(s.commessa || "", clienti))}</span>
                ${allegatiInfo(s)}
              </button>
              ${htmlStato("rimborsi", s)}
            </div>
            <span class="rk-azioni">
              <a class="btn btn-sm btn-invisible rk-copia-voce" href="#/richieste/km?r=${encodeURIComponent(s.id)}" title="Nuovo rimborso con questi dati" aria-label="Nuovo rimborso con questi dati">${ic.copy}</a>
              <button class="btn btn-sm btn-invisible btn-danger rk-elimina" type="button" title="Elimina dallo storico" aria-label="Elimina dallo storico">${ic.trash}</button>
            </span>
          </div>`).join("")
        : `<div class="Box-body text-small text-muted">${storico.length ? "Nessun rimborso in sospeso." : "Qui compariranno i rimborsi generati. Toccane uno per vederne i dettagli, il PDF e le ricevute; con l'icona copia ne crei uno nuovo con gli stessi dati."}</div>`);
    };
    const allegatiInfo = (s) => {
      const n = (s.ricevute || []).length;
      if (!s.pdf) return "";
      return `<span class="rk-allegati text-small text-muted">${ic.file}PDF${n ? ` + ${n} ${n === 1 ? "ricevuta" : "ricevute"}` : ""}</span>`;
    };
    // arrivo dalla ricerca rapida (#/…?vedi=id): mostra la voce nello storico
    // e apre il dettaglio
    if (params.get("vedi")) setTimeout(() => {
      const s = storico.find((x) => x.id === params.get("vedi"));
      mostraTrovato(root.querySelector(`#rk-storico .rk-storico-voce[data-id="${CSS.escape(params.get("vedi"))}"]`));
      if (s) apri(s);
      else flash("Questo rimborso non c'è più: forse è stato eliminato.", "warn", 4500);
    }, 50);
    // dai contatori della Dashboard: si va subito allo storico (su telefono sta sotto il modulo)
    if (params.get("filtro") === "sospeso") setTimeout(() => root.querySelector("#rk-storico")?.closest(".Box")?.scrollIntoView({ block: "start" }), 50);
    parametri({ filtro: null, vedi: null }); // usati: un ricaricamento non li ripete
    collegaStati($("#rk-storico"), { store, coll: COLL, storico, ridisegna: () => renderStorico() });

    // Elimina dallo storico subito, con "Annulla" per qualche secondo.
    $("#rk-storico").addEventListener("click", async (e) => {
      const fb = e.target.closest(".pr-filtro");
      if (fb) { filtro = fb.dataset.filtro; renderStorico(); return; }
      const link = e.target.closest(".rk-storico-link");
      if (link) { const s = storico.find((x) => x.id === link.closest(".rk-storico-voce").dataset.id); if (s) apri(s); return; }
      const b = e.target.closest(".rk-elimina");
      if (!b) return;
      const voce = storico.find((s) => s.id === b.closest(".rk-storico-voce").dataset.id);
      if (voce) elimina(voce);
    });


    // bozza lasciata a metà (non quando si copia un rimborso dello storico con ?r=)
    const ripresa = daStorico ? null : await leggiBozza(chiave);
    if (ripresa) {
      riempiForm(form, { ...ripresa.campi, dataCompilazione: oggiIso() });
      ricevute = (ripresa.ricevute || []).map((r) => ({ ...r, anteprima: r.tipo === "pdf" ? "" : URL.createObjectURL(new Blob([r.bytes], { type: "image/jpeg" })) }));
      form.elements.commessa.dispatchEvent(new Event("input", { bubbles: true })); // cliente accanto al codice
      flash("Ho ripreso il rimborso che stavi compilando. Per ricominciare usa Svuota campi.", "info", 5000);
    }
    renderRicevute(); renderStorico(); aggiornaKm(); aggiornaStato();
    if (daStorico) flash("Dati ricaricati dal rimborso del " + dataBreve(daStorico.dataIncarico) + ". Aggiungi le ricevute.", "info");

    return () => { bozza.subito(); ricevute.forEach((r) => r.anteprima && URL.revokeObjectURL(r.anteprima)); if (risultato) URL.revokeObjectURL(risultato.url); };
  },
};

