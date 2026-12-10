// Modulo Rimborso km: compila il modulo aziendale (PDF di 2 pagine) e aggiunge una pagina per ogni
// ricevuta Telepass. Il PDF si genera nel browser: le ricevute non vengono salvate da nessuna parte.
// Dati: users/{uid}/rimborsiConfig/modulo = { nome, dimensione, dati (base64) }  ← il modulo vuoto
//       users/{uid}/rimborsi/{id}         = { dati del modulo, ricevute: [{nome, importo, descrizione}] }

import { h, esc, flash, titoloPagina, icons } from "../core/ui.js";
import { caricaCommesse, caricaCommesseComplete } from "../core/commesse.js";
import { COLL_PROFILO, ID_PROFILO } from "../core/profilo.js";
import { oggiIso } from "./presenze.js";
import { generaRimborso, testoKm, righeSpese, nomeFile, dataBreve } from "../core/rimborso-pdf.js";

const COLL = "rimborsi";
const COLL_CONFIG = "rimborsiConfig";
const ID_MODULO = "modulo";
const MAX_LATO = 2000; // px: le foto/screenshot vengono ridotte e convertite in JPEG

const ic = {
  car: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M5.2 2.5h5.6c.62 0 1.2.33 1.51.87L13.9 6.1c.65.3 1.1.95 1.1 1.7v3.45a.75.75 0 0 1-.75.75h-.75v.75a1.25 1.25 0 0 1-2.5 0V12H5v.75a1.25 1.25 0 0 1-2.5 0V12h-.75a.75.75 0 0 1-.75-.75V7.8c0-.75.45-1.4 1.1-1.7l1.59-2.73A1.75 1.75 0 0 1 5.2 2.5Zm0 1.5a.25.25 0 0 0-.22.13L3.8 6.25h8.4l-1.18-2.12a.25.25 0 0 0-.22-.13Zm-2.45 3.75a.25.25 0 0 0-.25.25v2.5h11V8a.25.25 0 0 0-.25-.25ZM4.25 8.25a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm7.5 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg>',
  file: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z"/></svg>',
  upload: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14Z"/><path d="M11.78 4.72a.749.749 0 1 1-1.06 1.06L8.75 3.811V9.5a.75.75 0 0 1-1.5 0V3.811L5.28 5.78a.749.749 0 1 1-1.06-1.06l3.25-3.25a.749.749 0 0 1 1.06 0l3.25 3.25Z"/></svg>',
  share: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M3.75 6.5a.25.25 0 0 0-.25.25v6.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-6.5a.25.25 0 0 0-.25-.25h-1a.75.75 0 0 1 0-1.5h1c.966 0 1.75.784 1.75 1.75v6.5A1.75 1.75 0 0 1 12.25 15h-8.5A1.75 1.75 0 0 1 2 13.25v-6.5C2 5.784 2.784 5 3.75 5h1a.75.75 0 0 1 0 1.5ZM7.47.22a.75.75 0 0 1 1.06 0l2.25 2.25a.75.75 0 0 1-1.06 1.06l-.97-.97v6.69a.75.75 0 0 1-1.5 0V2.56l-.97.97a.75.75 0 0 1-1.06-1.06Z"/></svg>',
  eye: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 2c1.981 0 3.671.992 4.933 2.078 1.27 1.091 2.187 2.345 2.637 3.023a1.62 1.62 0 0 1 0 1.798c-.45.678-1.367 1.932-2.637 3.023C11.67 13.008 9.981 14 8 14c-1.981 0-3.671-.992-4.933-2.078C1.797 10.83.88 9.576.43 8.898a1.62 1.62 0 0 1 0-1.798c.45-.677 1.367-1.931 2.637-3.022C4.33 2.992 6.019 2 8 2ZM1.679 7.932a.12.12 0 0 0 0 .136c.411.622 1.241 1.75 2.366 2.717C5.176 11.758 6.527 12.5 8 12.5c1.473 0 2.825-.742 3.955-1.715 1.124-.967 1.954-2.096 2.366-2.717a.12.12 0 0 0 0-.136c-.412-.621-1.242-1.75-2.366-2.717C10.824 4.242 9.473 3.5 8 3.5c-1.473 0-2.825.742-3.955 1.715-1.124.967-1.954 2.096-2.366 2.717ZM8 10a2 2 0 1 1-.001-3.999A2 2 0 0 1 8 10Z"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/></svg>',
  history: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="m.427 1.927 1.215 1.215a8.002 8.002 0 1 1-1.6 5.685.75.75 0 1 1 1.493-.154 6.5 6.5 0 1 0 1.18-4.458l1.358 1.358A.25.25 0 0 1 3.896 6H.25A.25.25 0 0 1 0 5.75V2.104a.25.25 0 0 1 .427-.177ZM7.75 4a.75.75 0 0 1 .75.75v2.992l2.028.812a.75.75 0 0 1-.557 1.392l-2.5-1A.751.751 0 0 1 7 8.25v-3.5A.75.75 0 0 1 7.75 4Z"/></svg>',
};

const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fmtEuro = (n) => "€ " + (Number(n) || 0).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (s) => { const n = Number(String(s ?? "").replace(",", ".").trim()); return Number.isFinite(n) ? n : 0; };
const stessa = (a, b) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

function aBase64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function daBase64(b64) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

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
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    return new Uint8Array(await blob.arrayBuffer());
  } finally { URL.revokeObjectURL(url); }
}

export default {
  id: "rimborsi",
  title: "Rimborso km",
  icon: ic.car,

  async render(root, { store, profilo, aggiornaProfilo, params }) {
    const [config, storico, elencoCommesse, schede] = await Promise.all([
      store.get(COLL_CONFIG, ID_MODULO).catch(() => null),
      store.list(COLL).catch(() => []),
      caricaCommesse(store).catch(() => []),
      caricaCommesseComplete(store).catch(() => []),
    ]);
    let modulo = config?.dati ? { nome: config.nome, dimensione: config.dimensione, bytes: daBase64(config.dati) } : null;
    storico.sort((a, b) => String(b.creato || "").localeCompare(String(a.creato || "")));

    const nominativo = [profilo.cognome, profilo.nome].filter(Boolean).join(" ");
    const base = { dataCompilazione: oggiIso(), dataIncarico: oggiIso(), dataFine: "", ditta: "", commessa: "", motivo: "",
      kmAndata: "", andataRitorno: true, autoModello: profilo.autoModello || "", autoTarga: profilo.autoTarga || "", nominativo };
    const daStorico = params.get("r") ? storico.find((s) => s.id === params.get("r")) : null;
    const dati = daStorico ? { ...base, ...daStorico, dataCompilazione: oggiIso(), nominativo: base.nominativo || daStorico.nominativo } : base;

    let ricevute = []; // { id, nome, tipo, bytes, anteprima, importo, descrizione }
    let risultato = null; // { blob, nome, url }
    const ditte = [...new Set(storico.map((s) => s.ditta).concat(schede.map((c) => c.cliente)).filter(Boolean))];

    root.appendChild(h(titoloPagina("Rimborso km", ic.car)));
    root.appendChild(h(`
      <div class="layout layout-right rimborsi">
        <section class="stack">
          <form id="rk-form" class="Box" autocomplete="off">
            <div class="Box-header"><span class="Box-title">${ic.car} Trasferta</span></div>
            <div class="Box-body rk-griglia">
              <div class="form-group"><label for="rk-data">Data trasferta</label>
                <input class="form-control" type="date" id="rk-data" name="dataIncarico" value="${esc(dati.dataIncarico)}" required></div>
              <div class="form-group"><label for="rk-fine">Fino al <span class="text-muted text-small">(se più giorni)</span></label>
                <input class="form-control" type="date" id="rk-fine" name="dataFine" value="${esc(dati.dataFine)}"></div>
              <div class="form-group"><label for="rk-ditta">Presso la ditta</label>
                <input class="form-control" id="rk-ditta" name="ditta" list="rk-elenco-ditte" value="${esc(dati.ditta)}" placeholder="es. Cefla Imola" required></div>
              <div class="form-group"><label for="rk-commessa">Commessa</label>
                <input class="form-control" id="rk-commessa" name="commessa" list="rk-elenco-commesse" value="${esc(dati.commessa)}" required>
                <span class="note" id="rk-commessa-nota"></span></div>
              <div class="form-group rk-largo"><label for="rk-motivo">Indirizzo e motivo della visita</label>
                <input class="form-control" id="rk-motivo" name="motivo" value="${esc(dati.motivo)}" placeholder="es. visita sede e training su prodotti"></div>
              <div class="form-group"><label for="rk-km">Km sola andata</label>
                <input class="form-control" type="number" inputmode="decimal" min="0" step="0.1" id="rk-km" name="kmAndata" value="${esc(dati.kmAndata)}" required>
                <label class="rk-check"><input type="checkbox" name="andataRitorno" ${dati.andataRitorno !== false ? "checked" : ""}> Andata e ritorno</label></div>
              <div class="form-group"><label>Nel modulo</label>
                <div class="rk-anteprima-km" id="rk-km-testo">—</div></div>
              <div class="form-group"><label for="rk-auto">Auto</label>
                <input class="form-control" id="rk-auto" name="autoModello" value="${esc(dati.autoModello)}" placeholder="es. Ford Fiesta" required></div>
              <div class="form-group"><label for="rk-targa">Targa</label>
                <input class="form-control" id="rk-targa" name="autoTarga" value="${esc(dati.autoTarga)}" style="text-transform:uppercase" required></div>
              <div class="form-group"><label for="rk-comp">Data di compilazione</label>
                <input class="form-control" type="date" id="rk-comp" name="dataCompilazione" value="${esc(dati.dataCompilazione)}" required></div>
              <div class="form-group"><label for="rk-nome">Dipendente</label>
                <input class="form-control" id="rk-nome" name="nominativo" value="${esc(dati.nominativo)}" placeholder="Cognome Nome" required></div>
            </div>
          </form>

          <div class="Box">
            <div class="Box-header"><span class="Box-title">${ic.file} Ricevute Telepass</span><span class="spacer"></span>
              <label class="btn btn-sm">${ic.upload}<span>Aggiungi</span>
                <input type="file" id="rk-file" accept="image/*,application/pdf" multiple hidden></label></div>
            <div id="rk-ricevute"></div>
          </div>

          <div class="Box rk-genera">
            <div class="Box-body row">
              <button class="btn btn-primary" id="rk-genera" type="button">${ic.file}<span>Genera PDF</span></button>
              <span class="text-small text-muted" id="rk-riepilogo"></span>
            </div>
            <div id="rk-risultato"></div>
          </div>
        </section>

        <aside class="stack">
          <div class="Box">
            <div class="Box-header"><span class="Box-title">${ic.file} Modulo vuoto</span></div>
            <div class="Box-body" id="rk-modulo"></div>
          </div>
          <div class="Box">
            <div class="Box-header"><span class="Box-title">${ic.history} Rimborsi generati</span></div>
            <div id="rk-storico"></div>
          </div>
        </aside>
      </div>
      `));
    root.appendChild(h(`<div>
      <datalist id="rk-elenco-commesse">${elencoCommesse.map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      <datalist id="rk-elenco-ditte">${ditte.map((c) => `<option value="${esc(c)}">`).join("")}</datalist></div>`));

    const form = root.querySelector("#rk-form");
    const $ = (s) => root.querySelector(s);

    const leggi = () => {
      const f = form.elements;
      return {
        dataIncarico: f.dataIncarico.value, dataFine: f.dataFine.value, ditta: f.ditta.value.trim(),
        commessa: f.commessa.value.trim(), motivo: f.motivo.value.trim(), kmAndata: numero(f.kmAndata.value),
        andataRitorno: f.andataRitorno.checked, autoModello: f.autoModello.value.trim(),
        autoTarga: f.autoTarga.value.trim().toUpperCase(), dataCompilazione: f.dataCompilazione.value,
        nominativo: f.nominativo.value.trim(),
      };
    };

    // ---- Modulo vuoto (caricato una volta, salvato nel database) ----
    const renderModulo = () => {
      $("#rk-modulo").innerHTML = modulo
        ? `<div class="rk-modulo-ok"><span class="Label Label--success">Pronto</span>
             <span class="text-small text-truncate" title="${esc(modulo.nome)}">${esc(modulo.nome)}</span></div>
           <label class="btn btn-sm" style="margin-top:8px">Sostituisci<input type="file" id="rk-modulo-file" accept="application/pdf" hidden></label>`
        : `<p class="text-small" style="margin:0 0 8px">Carica una volta il PDF vuoto del modulo rimborso (2 pagine). Resta salvato nel tuo account.</p>
           <label class="btn btn-sm">${ic.upload}<span>Carica modulo PDF</span><input type="file" id="rk-modulo-file" accept="application/pdf" hidden></label>`;
    };
    root.addEventListener("change", async (e) => {
      if (e.target.id !== "rk-modulo-file" || !e.target.files[0]) return;
      const file = e.target.files[0];
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") { flash("Il file non è un PDF.", "error"); return; }
      try {
        await store.set(COLL_CONFIG, ID_MODULO, { nome: file.name, dimensione: file.size, dati: aBase64(bytes) });
        modulo = { nome: file.name, dimensione: file.size, bytes };
        renderModulo(); aggiornaStato();
        flash("Modulo salvato.", "success");
      } catch (err) { console.error(err); flash("Non riesco a salvare il modulo: " + err.message, "error"); }
    });

    // ---- Km e commessa ----
    const aggiornaKm = () => { $("#rk-km-testo").textContent = testoKm(form.elements.kmAndata.value.replace(",", "."), form.elements.andataRitorno.checked) || "—"; };
    let commessaAuto = !dati.commessa;
    const suggerisciCommessa = async () => {
      const giorno = form.elements.dataIncarico.value;
      const nota = $("#rk-commessa-nota");
      nota.textContent = "";
      if (!giorno) return;
      const rec = await store.get("presenze", giorno).catch(() => null);
      if (rec?.commessa) {
        if (commessaAuto || !form.elements.commessa.value.trim()) { form.elements.commessa.value = rec.commessa; commessaAuto = true; suggerisciDitta(); }
        nota.textContent = `Dal Timesheet del ${dataBreve(giorno)}${rec.tipo === "trasferta" ? " (trasferta)" : ""}.`;
      }
    };
    const suggerisciDitta = () => {
      if (form.elements.ditta.value.trim()) return;
      const scheda = schede.find((c) => stessa(c.nome, form.elements.commessa.value));
      if (scheda?.cliente) form.elements.ditta.value = scheda.cliente;
    };
    form.addEventListener("input", (e) => {
      if (e.target.name === "commessa") commessaAuto = false;
      aggiornaKm(); aggiornaStato();
    });
    form.addEventListener("change", (e) => {
      if (e.target.name === "dataIncarico") suggerisciCommessa();
      if (e.target.name === "commessa") suggerisciDitta();
      aggiornaKm(); aggiornaStato();
    });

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
              <input class="form-control form-control-sm rk-descr" value="${esc(r.descrizione)}" aria-label="Descrizione" style="width:90px">
              <span class="rk-euro">€</span><input class="form-control form-control-sm rk-importo" inputmode="decimal" value="${esc(r.importo)}" placeholder="0,00" aria-label="Importo" style="width:80px">
            </div>
          </div>
          <span class="spacer"></span>
          <button class="btn btn-sm btn-invisible btn-danger rk-togli" type="button" title="Togli">${ic.trash}</button>
        </div>`).join("") + `
        <div class="Box-row rk-totale"><span class="text-muted">Pedaggi</span><span class="spacer"></span><strong>${fmtEuro(totale)}</strong></div>`;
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
      renderRicevute(); aggiornaStato();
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
      if (e.target.classList.contains("rk-descr")) r.descrizione = e.target.value;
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
      renderRicevute(); aggiornaStato();
    });

    // ---- Riepilogo e generazione ----
    const aggiornaStato = () => {
      const pagine = 2 + ricevute.length;
      const totale = ricevute.reduce((s, r) => s + numero(r.importo), 0);
      $("#rk-riepilogo").textContent = modulo
        ? `${pagine} pagine: modulo + ${ricevute.length} ${ricevute.length === 1 ? "ricevuta" : "ricevute"}${totale ? ` · pedaggi ${fmtEuro(totale)}` : ""}`
        : "Carica prima il modulo vuoto (riquadro «Modulo vuoto»).";
      $("#rk-genera").disabled = !modulo;
      if (risultato) { URL.revokeObjectURL(risultato.url); risultato = null; $("#rk-risultato").innerHTML = ""; }
    };

    $("#rk-genera").addEventListener("click", async () => {
      if (!form.reportValidity()) return;
      const d = leggi();
      const btn = $("#rk-genera");
      btn.disabled = true; btn.querySelector("span").textContent = "Genero…";
      try {
        const rics = ricevute.map((r) => ({ bytes: r.bytes, tipo: r.tipo, importo: numero(r.importo), descrizione: r.descrizione.trim() || "autost." }));
        const bytes = await generaRimborso(modulo.bytes, d, rics);
        const nome = nomeFile(profilo.cognome || d.nominativo.split(" ")[0], d.dataIncarico);
        const blob = new Blob([bytes], { type: "application/pdf" });
        aggiornaStato(); // azzera il risultato precedente
        risultato = { blob, nome, url: URL.createObjectURL(blob) };
        const file = new File([blob], nome, { type: "application/pdf" });
        const puoCondividere = !!(navigator.canShare && navigator.canShare({ files: [file] }));
        $("#rk-risultato").innerHTML = `
          <div class="Box-row rk-pronto">
            <div class="rk-pronto-file">${ic.file}<div><strong>${esc(nome)}</strong>
              <div class="text-small text-muted">${2 + rics.length} pagine · ${Math.max(1, Math.round(blob.size / 1024))} KB</div></div></div>
            <div class="row">
              <a class="btn btn-primary" href="${risultato.url}" download="${esc(nome)}">${icons.download}<span>Scarica</span></a>
              ${puoCondividere ? `<button class="btn" type="button" id="rk-condividi">${ic.share}<span>Condividi / Mail</span></button>` : ""}
              <a class="btn" href="${risultato.url}" target="_blank" rel="noopener">${ic.eye}<span>Apri</span></a>
            </div>
          </div>`;
        $("#rk-condividi")?.addEventListener("click", () => {
          navigator.share({ files: [file], title: `Rimborso km ${dataBreve(d.dataIncarico)}` }).catch(() => {});
        });

        // Storico (senza le ricevute) e auto nel profilo
        const voce = { ...d, ricevute: rics.map((r, i) => ({ nome: ricevute[i].nome, importo: r.importo, descrizione: r.descrizione })),
          totaleSpese: righeSpese(rics).reduce((s, r) => s + r.importo, 0), nomeFile: nome, creato: new Date().toISOString() };
        const id = nuovoId();
        store.set(COLL, id, voce).then(() => { storico.unshift({ id, ...voce }); renderStorico(); }).catch((e) => console.warn("Storico non salvato", e));
        if (d.autoModello !== (profilo.autoModello || "") || d.autoTarga !== (profilo.autoTarga || "")) {
          const nuovo = { ...profilo, autoModello: d.autoModello, autoTarga: d.autoTarga };
          store.update(COLL_PROFILO, ID_PROFILO, { autoModello: d.autoModello, autoTarga: d.autoTarga })
            .then(() => aggiornaProfilo?.(nuovo)).catch(() => {});
        }
      } catch (err) {
        console.error(err);
        flash("Errore nella generazione del PDF: " + err.message, "error", 6000);
      } finally {
        btn.disabled = false; btn.querySelector("span").textContent = "Genera PDF";
      }
    });

    // ---- Storico ----
    const renderStorico = () => {
      $("#rk-storico").innerHTML = storico.length
        ? storico.slice(0, 12).map((s) => `
          <a class="Box-row rk-storico-voce" href="#/rimborsi?r=${encodeURIComponent(s.id)}" title="Riapri con questi dati">
            <div class="row"><strong>${esc(dataBreve(s.dataIncarico))}</strong><span class="text-truncate">${esc(s.ditta || "")}</span></div>
            <div class="text-small text-muted text-truncate">${esc(testoKm(s.kmAndata, s.andataRitorno !== false))} km${s.totaleSpese ? ` · ${fmtEuro(s.totaleSpese)}` : ""} · ${esc(s.commessa || "")}</div>
          </a>`).join("")
        : `<div class="Box-body text-small text-muted">Qui compariranno i rimborsi generati. Toccane uno per ricompilarlo con gli stessi dati.</div>`;
    };

    renderModulo(); renderRicevute(); renderStorico(); aggiornaKm(); aggiornaStato();
    if (!daStorico) suggerisciCommessa();
    if (daStorico) flash("Dati ricaricati dal rimborso del " + dataBreve(daStorico.dataIncarico) + ". Aggiungi le ricevute.", "info");

    return () => { ricevute.forEach((r) => r.anteprima && URL.revokeObjectURL(r.anteprima)); if (risultato) URL.revokeObjectURL(risultato.url); };
  },
};

