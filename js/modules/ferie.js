// Scheda "Ferie e Permessi" della pagina Richieste (js/modules/richieste.js): compila il "Modulo di richiesta ferie / modifica orario di lavoro" (matrice in assets/)
// con la firma del richiedente scritta a mano. Il PDF si genera nel browser e (dal 1.24.0) si salva su
// Google Drive in "GS Hub/Richieste/Ferie e Permessi"; dallo storico si apre il dettaglio in sola lettura.
// Dati: users/{uid}/richieste/{id} = dati della richiesta + pdf?: {nome, driveId, url, dimensione, pagine} (storico)

import { h, esc, flash, icons, nuovoId } from "../core/ui.js";
import { PERCORSO_FERIE } from "../core/drive.js";
import { mostraTrovato } from "../core/ricerca.js";
import { parametri } from "../core/navigazione.js";
import { leggiBozza, cancellaBozza, salvataggioBozza, campiForm, riempiForm, chiaveBozza } from "../core/bozze.js";
import { oggiIso } from "./presenze.js";
import { caricaFirma, scaricaPdf } from "../core/firma.js";
import { nomeModuli } from "../core/profilo.js";
import { htmlStato, htmlFiltro, collegaStati, inSospeso, stato, quandoStato } from "../core/pratiche.js";
import { salvataggioDrive, ic as icd } from "../core/dettaglio.js";
import { apriRichiesta, descrRichiesta, eliminaPratica, nomeUnico } from "../core/dettaglio-pratiche.js";
import { generaRichiesta, testoRichiesta, nomeFileRichiesta, dataLunga } from "../core/richiesta-pdf.js";

const COLL = "richieste";
const URL_MATRICE = "assets/RICHIESTA_FERIE_ver10_compilabile.pdf";
const NOME_MATRICE = "RICHIESTA FERIE ver10 compilabile.pdf";

const ic = {
  sole: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-1.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm5.657-8.157a.75.75 0 0 1 0 1.061l-1.061 1.06a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734l1.06-1.06a.75.75 0 0 1 1.06 0Zm-9.193 9.193a.75.75 0 0 1 0 1.06l-1.06 1.061a.75.75 0 1 1-1.061-1.06l1.06-1.061a.75.75 0 0 1 1.061 0ZM8 0a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0V.75A.75.75 0 0 1 8 0ZM3 8a.75.75 0 0 1-.75.75H.75a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 3 8Zm13 0a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 16 8Zm-8 5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 8 13Zm3.536-1.464a.75.75 0 0 1 1.06 0l1.061 1.06a.75.75 0 0 1-1.06 1.061l-1.061-1.06a.75.75 0 0 1 0-1.061ZM2.343 2.343a.75.75 0 0 1 1.061 0l1.06 1.06a.751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018l-1.06-1.06a.75.75 0 0 1 0-1.06Z"/></svg>',
  file: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z"/></svg>',
  copy: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/></svg>',
  history: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="m.427 1.927 1.215 1.215a8.002 8.002 0 1 1-1.6 5.685.75.75 0 1 1 1.493-.154 6.5 6.5 0 1 0 1.18-4.458l1.358 1.358A.25.25 0 0 1 3.896 6H.25A.25.25 0 0 1 0 5.75V2.104a.25.25 0 0 1 .427-.177ZM7.75 4a.75.75 0 0 1 .75.75v2.992l2.028.812a.75.75 0 0 1-.557 1.392l-2.5-1A.751.751 0 0 1 7 8.25v-3.5A.75.75 0 0 1 7.75 4Z"/></svg>',
};


export default {
  id: "ferie",
  title: "Ferie e Permessi",
  icon: ic.sole,

  async render(root, { store, profilo, params }) {
    const storico = (await store.list(COLL).catch(() => [])).sort((a, b) => String(b.creato || "").localeCompare(String(a.creato || "")));
    const nomeProfilo = nomeModuli(profilo); // regola unica: "Cognome Nome"
    const base = { reparto: profilo.reparto || storico[0]?.reparto || "", data: oggiIso(), nome: nomeProfilo, tipo: "ferie",
      giorno: oggiIso(), ingresso: "", uscita: "", assenzaDa: "", assenzaA: "", ferieDal: oggiIso(), ferieAl: "", motivo: "" };
    const daStorico = params.get("r") ? storico.find((s) => s.id === params.get("r")) : null;
    const dati = daStorico ? { ...base, ...daStorico, data: oggiIso(), nome: nomeProfilo || daStorico.nome } : base;
    let risultato = null;
    const inAttesa = new Map(); // id → { sezione, file, pagine }: PDF generati in questa visita e non ancora su Drive

    const ora = (name, v) => `<input class="form-control rq-ora" type="time" name="${name}" value="${esc(v)}" step="300">`;
    root.appendChild(h(`
      <div class="layout layout-right rimborsi richieste">
        <section class="stack">
          <form id="rq-form" class="Box" autocomplete="off">
            <button class="btn btn-sm btn-invisible rk-svuota" type="button" id="rq-svuota" title="Svuota tutti i campi">${icd.svuota}<span>Svuota campi</span></button>
            <div class="Box-body">
              <div class="rk-griglia rq-anag">
                <div class="form-group rk-largo"><label for="rq-reparto">Reparto</label>
                  <input class="form-control" id="rq-reparto" name="reparto" value="${esc(dati.reparto)}" placeholder="es. UTE CEFLA PESARO" required></div>
                <div class="form-group"><label for="rq-data">Data</label>
                  <input class="form-control" type="date" id="rq-data" name="data" value="${esc(dati.data)}" required></div>
                <div class="form-group"><label for="rq-nome">Nome <span class="text-muted text-small">(Cognome Nome)</span></label>
                  <input class="form-control" id="rq-nome" name="nome" value="${esc(dati.nome)}" placeholder="Cognome Nome" required></div>
              </div>

              <div class="form-group"><label>Tipo di richiesta</label>
                <div class="BtnGroup rq-tipo" role="radiogroup">
                  <label class="btn"><input type="radio" name="tipo" value="ferie" ${dati.tipo === "ferie" ? "checked" : ""}> Ferie</label>
                  <label class="btn"><input type="radio" name="tipo" value="orario" ${dati.tipo !== "ferie" ? "checked" : ""}> Permesso</label>
                </div></div>

              <div class="rq-sezione" data-tipo="ferie">
                <div class="rk-griglia">
                  <div class="form-group"><label for="rq-dal">Dal giorno</label>
                    <input class="form-control" type="date" id="rq-dal" name="ferieDal" value="${esc(dati.ferieDal)}"></div>
                  <div class="form-group"><label for="rq-al">Al giorno <span class="text-muted text-small">(compreso)</span></label>
                    <input class="form-control" type="date" id="rq-al" name="ferieAl" value="${esc(dati.ferieAl)}"></div>
                </div>
              </div>

              <div class="rq-sezione" data-tipo="orario">
                <div class="form-group"><label for="rq-giorno">Per il giorno</label>
                  <input class="form-control" type="date" id="rq-giorno" name="giorno" value="${esc(dati.giorno)}" style="max-width:220px"></div>
                <div class="rq-orari">
                  <label class="rq-voce"><input type="checkbox" name="conIngresso" ${dati.ingresso ? "checked" : ""}> Ingresso alle ore</label>${ora("ingresso", dati.ingresso)}<span></span><span></span>
                  <label class="rq-voce"><input type="checkbox" name="conUscita" ${dati.uscita ? "checked" : ""}> Uscita alle ore</label>${ora("uscita", dati.uscita)}<span></span><span></span>
                  <label class="rq-voce"><input type="checkbox" name="conAssenza" ${dati.assenzaDa || dati.assenzaA ? "checked" : ""}> Assenza dalle ore</label>${ora("assenzaDa", dati.assenzaDa)}<span class="rq-alle">alle ore</span>${ora("assenzaA", dati.assenzaA)}
                </div>
              </div>

              <div class="form-group" style="margin-top:12px"><label for="rq-motivo">Motivo della richiesta</label>
                <input class="form-control" id="rq-motivo" name="motivo" value="${esc(dati.motivo)}" placeholder="es. visita medica"></div>
              <p class="note" style="margin:0">Esito, firme del responsabile e della direzione restano vuoti. La firma del richiedente è inserita a mano con il tuo nome.</p>
            </div>
          </form>

          <div class="Box rk-genera">
            <div class="Box-row rk-sintesi">
              <div class="row"><strong class="text-small">Riepilogo</strong><span class="spacer"></span>
                <button class="btn btn-sm" type="button" id="rq-copia">${ic.copy}<span>Copia</span></button></div>
              <pre class="rq-testo" id="rq-sintesi"></pre>
            </div>
            <div class="Box-body row">
              <button class="btn btn-primary" id="rq-genera" type="button">${ic.file}<span>Genera PDF</span></button>
              <div class="rk-genera-info">
                <span class="text-small text-muted rk-matrice">${ic.file}Generato partendo da <strong>${esc(NOME_MATRICE)}</strong></span>
              </div>
            </div>
            <div id="rq-risultato"></div>
          </div>
        </section>

        <aside class="stack">
          <div class="Box">
            <div class="Box-header"><span class="Box-title">${ic.history} Richieste generate</span></div>
            <div id="rq-storico"></div>
          </div>
        </aside>
      </div>`));

    const form = root.querySelector("#rq-form");
    const $ = (s) => root.querySelector(s);
    const f = form.elements;

    // Bozza: la richiesta compilata a metà resta sul dispositivo finché non generi il PDF o premi "Svuota campi"
    const chiave = chiaveBozza(store, "ferie-permessi");
    const bozza = salvataggioBozza(chiave, () => ({ campi: campiForm(form) }));
    const scarta = () => { bozza.annulla(); cancellaBozza(chiave); };
    form.addEventListener("input", () => bozza.salva());
    form.addEventListener("change", () => bozza.salva());

    const leggi = () => {
      const tipo = f.tipo.value === "orario" ? "orario" : "ferie";
      const d = { reparto: f.reparto.value.trim(), data: f.data.value, nome: f.nome.value.trim(), tipo, motivo: f.motivo.value.trim(),
        giorno: "", ingresso: "", uscita: "", assenzaDa: "", assenzaA: "", ferieDal: "", ferieAl: "" };
      if (tipo === "ferie") { d.ferieDal = f.ferieDal.value; d.ferieAl = f.ferieAl.value || f.ferieDal.value; }
      else {
        d.giorno = f.giorno.value;
        if (f.conIngresso.checked) d.ingresso = f.ingresso.value;
        if (f.conUscita.checked) d.uscita = f.uscita.value;
        if (f.conAssenza.checked) { d.assenzaDa = f.assenzaDa.value; d.assenzaA = f.assenzaA.value; }
      }
      return d;
    };

    const aggiorna = () => {
      const tipo = f.tipo.value;
      root.querySelectorAll(".rq-sezione").forEach((s) => { s.hidden = s.dataset.tipo !== tipo; });
      root.querySelectorAll(".rq-tipo .btn").forEach((b) => b.classList.toggle("is-selected", b.querySelector("input").checked));
      f.ingresso.disabled = !f.conIngresso.checked;
      f.uscita.disabled = !f.conUscita.checked;
      f.assenzaDa.disabled = f.assenzaA.disabled = !f.conAssenza.checked;
      $("#rq-sintesi").textContent = testoRichiesta(leggi());
      if (risultato) { URL.revokeObjectURL(risultato.url); risultato = null; $("#rq-risultato").innerHTML = ""; }
    };
    form.addEventListener("input", aggiorna);
    form.addEventListener("change", (e) => {
      if (e.target.name === "ferieDal" && (!f.ferieAl.value || f.ferieAl.value < f.ferieDal.value)) f.ferieAl.value = f.ferieDal.value;
      if (e.target.type === "checkbox" && e.target.checked) e.target.closest("label").nextElementSibling?.focus();
      aggiorna();
    });

    // "Svuota campi": il modulo torna come in una richiesta nuova (reparto e nome dal profilo); un PDF appena generato resta sotto.
    const svuota = () => {
      const v = { ...base, data: oggiIso(), ferieDal: oggiIso(), giorno: oggiIso() };
      for (const k of ["reparto", "data", "nome", "ferieDal", "ferieAl", "giorno", "ingresso", "uscita", "assenzaDa", "assenzaA", "motivo"]) f[k].value = v[k] || "";
      form.querySelector(`input[name="tipo"][value="${v.tipo}"]`).checked = true;
      f.conIngresso.checked = f.conUscita.checked = f.conAssenza.checked = false;
      const r = risultato; risultato = null; aggiorna(); risultato = r; // aggiorna() toglierebbe il PDF appena generato
      if (/[?&]r=/.test(location.hash)) history.replaceState(history.state, "", "#/richieste/ferie");
      scarta();
    };
    $("#rq-svuota").addEventListener("click", () => { svuota(); f.motivo.focus({ preventScroll: true }); });

    $("#rq-copia").addEventListener("click", async () => {
      const b = $("#rq-copia");
      try {
        await navigator.clipboard.writeText(testoRichiesta(leggi()));
        b.innerHTML = `${ic.check}<span>Copiato</span>`;
        setTimeout(() => { b.innerHTML = `${ic.copy}<span>Copia</span>`; }, 1800);
      } catch { flash("Non riesco a copiare: seleziona il testo e copialo a mano.", "error"); }
    });

    const valida = (d) => {
      if (d.tipo === "ferie") {
        if (!d.ferieDal) return "Indica il primo giorno di ferie.";
        if (d.ferieAl < d.ferieDal) return "Il giorno di fine ferie è prima di quello di inizio.";
      } else {
        if (!d.giorno) return "Indica il giorno del permesso.";
        if (!d.ingresso && !d.uscita && !d.assenzaDa && !d.assenzaA) return "Scegli ingresso, uscita o assenza e indica l'orario.";
        if ((f.conIngresso.checked && !d.ingresso) || (f.conUscita.checked && !d.uscita) || (f.conAssenza.checked && (!d.assenzaDa || !d.assenzaA))) return "Completa gli orari selezionati.";
      }
      return "";
    };

    $("#rq-genera").addEventListener("click", async () => {
      if (!form.reportValidity()) return;
      const d = leggi();
      const errore = valida(d);
      if (errore) { flash(errore, "error"); return; }
      store.preparaDrive?.(); // rinnova l'accesso a Drive finché il clic vale per aprire il popup
      const btn = $("#rq-genera");
      btn.disabled = true; btn.querySelector("span").textContent = "Genero…";
      try {
        const firma = await caricaFirma().catch((e) => { console.warn("Firma in stampatello:", e); return null; });
        const bytes = await generaRichiesta(await scaricaPdf(URL_MATRICE), d, firma);
        const nome = nomeUnico(nomeFileRichiesta(profilo.cognome || d.nome.split(" ")[0], d), storico);
        const blob = new Blob([bytes], { type: "application/pdf" });
        aggiorna();
        risultato = { url: URL.createObjectURL(blob) };
        scarta(); // PDF generato: la bozza non serve più (il modulo resta compilato sulla pagina)
        $("#rq-risultato").innerHTML = `
          <div class="Box-row rk-pronto">
            <div class="rk-pronto-file">${ic.file}<div><strong>${esc(nome)}</strong>
              <div class="text-small text-muted">1 pagina · ${Math.max(1, Math.round(blob.size / 1024))} KB</div></div></div>
            <div class="row"><a class="btn btn-primary" href="${risultato.url}" download="${esc(nome)}">${icons.download}<span>Scarica</span></a></div>
          </div>`;
        const voce = { ...d, nomeFile: nome, creato: new Date().toISOString(), stato: "dainviare" };
        const id = nuovoId();
        $("#rq-risultato").appendChild(h(`<div class="Box-row" id="rq-drive"></div>`));
        store.set(COLL, id, voce).then(() => {
          storico.unshift({ id, ...voce }); renderStorico();
          inAttesa.set(id, { sezione: PERCORSO_FERIE, file: [{ nome, bytes, tipo: "application/pdf" }], pagine: 1 });
          collegaDrive($("#rq-drive") || document.createElement("div"), id, true);
        }).catch((e) => { console.warn("Storico non salvato", e); $("#rq-drive")?.remove(); });
      } catch (err) {
        console.error(err);
        flash("Errore nella generazione del PDF: " + err.message, "error", 6000);
      } finally {
        btn.disabled = false; btn.querySelector("span").textContent = "Genera PDF";
      }
    });

    // ---- Storico ----
    const dettaglio = (s) => (s.tipo === "ferie" ? "" : [s.ingresso && `ingresso ${s.ingresso}`, s.uscita && `uscita ${s.uscita}`,
      (s.assenzaDa || s.assenzaA) && `assenza ${s.assenzaDa}–${s.assenzaA}`].filter(Boolean).join(", "));
    // ---- PDF su Drive e dettaglio ----
    const collegaDrive = (el, id, auto) => salvataggioDrive(el, store, { id, auto,
      lavoro: () => inAttesa.get(id) || null,
      fatto: async (res) => {
        const l = inAttesa.get(id), voce = storico.find((s) => s.id === id);
        const pdf = { ...res.file[0], pagine: l.pagine };
        await store.update(COLL, id, { pdf });
        inAttesa.delete(id);
        if (voce) voce.pdf = pdf;
        return { url: pdf.url, testo: `GS Hub / Richieste / Ferie e Permessi / ${pdf.nome}` };
      } });

    const descr = descrRichiesta;
    // Eliminazione (dalla lista o dal dettaglio), con "Annulla"
    const elimina = (voce) => {
      let pos = -1;
      return eliminaPratica(store, COLL, voce, {
        tolto: () => { pos = storico.indexOf(voce); if (pos >= 0) storico.splice(pos, 1); inAttesa.delete(voce.id); renderStorico(); },
        rimesso: () => { storico.splice(Math.min(Math.max(pos, 0), storico.length), 0, voce); renderStorico(); },
      });
    };
    const apri = (s) => apriRichiesta(s, { store, profilo, onPdf: () => renderStorico(), onStato: () => renderStorico(),
      elimina,
      senzaPdf: (el) => { if (!inAttesa.has(s.id)) return false; collegaDrive(el, s.id, false); return true; } });

    // ?filtro=sospeso (dai contatori della Dashboard): lo storico parte filtrato; il parametro poi si toglie
    let filtro = params.get("filtro") === "sospeso" ? "sospeso" : "tutte";
    const renderStorico = () => {
      const voci = filtro === "sospeso" ? storico.filter((s) => inSospeso("richieste", s)) : storico;
      $("#rq-storico").innerHTML = (storico.length ? htmlFiltro("richieste", storico, filtro) : "") + (voci.length
        ? voci.map((s) => `
          <div class="Box-row rk-storico-voce" data-id="${esc(s.id)}">
            <div class="pr-info">
              <button type="button" class="rk-storico-link" title="Vedi i dettagli">
                <span class="row"><strong>${esc(descr(s))}</strong></span>
                ${s.tipo === "ferie" && s.stato === "approvata" && s.giorniFerie?.length ? `<span class="text-small color-fg-success rq-timesheet">${ic.check} ${s.giorniFerie.length === 1 ? "1 giorno" : s.giorniFerie.length + " giorni"} nel Timesheet</span>` : ""}
                <span class="text-small text-muted text-truncate">${esc([dettaglio(s), s.motivo].filter(Boolean).join(" · ") || "—")}</span>
                ${s.pdf ? `<span class="rk-allegati text-small text-muted">${icd.file}PDF su Drive</span>` : ""}
              </button>
              ${htmlStato("richieste", s)}
            </div>
            <span class="rk-azioni">
              <a class="btn btn-sm btn-invisible rk-copia-voce" href="#/richieste/ferie?r=${encodeURIComponent(s.id)}" title="Nuova richiesta con questi dati" aria-label="Nuova richiesta con questi dati">${ic.copy}</a>
              <button class="btn btn-sm btn-invisible btn-danger rk-elimina" type="button" title="Elimina dallo storico" aria-label="Elimina dallo storico">${ic.trash}</button>
            </span>
          </div>`).join("")
        : `<div class="Box-body text-small text-muted">${storico.length ? "Nessuna richiesta in sospeso." : "Qui compariranno le richieste generate. Toccane una per vederne i dettagli e il PDF; con l'icona copia ne crei una nuova con gli stessi dati."}</div>`);
    };
    // arrivo dalla ricerca rapida (#/…?vedi=id): mostra la voce nello storico
    // e apre il dettaglio
    if (params.get("vedi")) setTimeout(() => {
      const s = storico.find((x) => x.id === params.get("vedi"));
      mostraTrovato(root.querySelector(`#rq-storico .rk-storico-voce[data-id="${CSS.escape(params.get("vedi"))}"]`));
      if (s) apri(s);
      else flash("Questa richiesta non c'è più: forse è stata eliminata.", "warn", 4500);
    }, 50);
    // dai contatori della Dashboard: si va subito allo storico (su telefono sta sotto il modulo)
    if (params.get("filtro") === "sospeso") setTimeout(() => root.querySelector("#rq-storico")?.closest(".Box")?.scrollIntoView({ block: "start" }), 50);
    parametri({ filtro: null, vedi: null }); // usati: un ricaricamento non li ripete
    // Ferie approvate → giorni segnati nel Timesheet: lo fa cambiaStato (core/pratiche.js)
    collegaStati($("#rq-storico"), { store, coll: COLL, storico, ridisegna: () => renderStorico() });
    $("#rq-storico").addEventListener("click", async (e) => {
      const fb = e.target.closest(".pr-filtro");
      if (fb) { filtro = fb.dataset.filtro; renderStorico(); return; }
      const link = e.target.closest(".rk-storico-link");
      if (link) { const s = storico.find((x) => x.id === link.closest(".rk-storico-voce").dataset.id); if (s) apri(s); return; }
      const b = e.target.closest(".rk-elimina");
      if (!b) return;
      const voce = storico.find((s) => s.id === b.closest(".rk-storico-voce").dataset.id);
      if (voce) elimina(voce);
    });

    // bozza lasciata a metà (non quando si copia una richiesta dello storico con ?r=)
    const ripresa = daStorico ? null : await leggiBozza(chiave);
    if (ripresa) {
      riempiForm(form, { ...ripresa.campi, data: oggiIso() });
      flash("Ho ripreso la richiesta che stavi compilando. Per ricominciare usa Svuota campi.", "info", 5000);
    }
    renderStorico(); aggiorna();
    if (daStorico) flash("Dati ricaricati da una richiesta precedente.", "info");
    return () => { bozza.subito(); if (risultato) URL.revokeObjectURL(risultato.url); };
  },
};
