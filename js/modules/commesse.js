// Modulo Commesse: anagrafica delle commesse con referente, contatti, note e allegati.
// Dati: users/{uid}/commesse/{chiave} = { nome, cliente, stato, referente, contatti, note, allegati }
//       users/{uid}/allegati/{id}     = { nome, tipo, dimensione, dati (base64) }  ← solo file caricati

import { h, esc, flash, titoloPagina, annullabile, nuovoId } from "../core/ui.js";
import { caricaFile, cartellaCommessa, cestinaFile, DriveScaduto, DrivePermesso, MSG_PERMESSO } from "../core/drive.js";
import { indietroA } from "../core/navigazione.js";
import { leggiBozza, cancellaBozza, salvataggioBozza, chiaveBozza } from "../core/bozze.js";
import { riquadroFasi } from "../core/fasi-commessa.js";
import { oggiIso } from "./presenze.js";
import { COLL_COMMESSE, STATI, chiaveCommessa, caricaCommesseComplete, rinominaCommessa } from "../core/commesse.js";

const COLL_FILE = "allegati";
const MAX_FILE = 700 * 1024; // 700 KB: il file finisce nel database, meglio tenerlo piccolo

const ic = {
  briefcase: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.75 0h2.5C10.216 0 11 .784 11 1.75V3h3.25c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25v-8.5C0 3.784.784 3 1.75 3H5V1.75C5 .784 5.784 0 6.75 0ZM3.5 9.5a3.49 3.49 0 0 1-2-.627v4.377c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V8.873a3.49 3.49 0 0 1-2 .627Zm-1.75-5a.25.25 0 0 0-.25.25V6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V4.75a.25.25 0 0 0-.25-.25H1.75ZM9.5 3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25V3Z"/></svg>',
  person: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M10.561 8.073a6.005 6.005 0 0 1 3.432 5.142.75.75 0 1 1-1.498.07 4.5 4.5 0 0 0-8.99 0 .75.75 0 0 1-1.498-.07 6.004 6.004 0 0 1 3.431-5.142 3.999 3.999 0 1 1 5.123 0ZM10.5 5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z"/></svg>',
  people: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 5.5a3.5 3.5 0 1 1 5.898 2.549 5.508 5.508 0 0 1 3.034 4.084.75.75 0 1 1-1.482.235 4 4 0 0 0-7.9 0 .75.75 0 0 1-1.482-.236A5.507 5.507 0 0 1 3.102 8.05 3.493 3.493 0 0 1 2 5.5ZM11 4a3.001 3.001 0 0 1 2.22 5.018 5.01 5.01 0 0 1 2.56 3.012.749.749 0 0 1-.885.954.752.752 0 0 1-.549-.514 3.507 3.507 0 0 0-2.522-2.372.75.75 0 0 1-.574-.73v-.352a.75.75 0 0 1 .416-.672A1.5 1.5 0 0 0 11 5.5.75.75 0 0 1 11 4Zm-5.5-.5a2 2 0 1 0-.001 3.999A2 2 0 0 0 5.5 3.5Z"/></svg>',
  note: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M0 3.75C0 2.784.784 2 1.75 2h12.5c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 14H1.75A1.75 1.75 0 0 1 0 12.25Zm1.75-.25a.25.25 0 0 0-.25.25v8.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25v-8.5a.25.25 0 0 0-.25-.25ZM3.5 6.25a.75.75 0 0 1 .75-.75h7a.75.75 0 0 1 0 1.5h-7a.75.75 0 0 1-.75-.75Zm.75 2.25h4a.75.75 0 0 1 0 1.5h-4a.75.75 0 0 1 0-1.5Z"/></svg>',
  paperclip: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M12.212 3.02a1.753 1.753 0 0 0-2.478.003l-5.83 5.83a3.007 3.007 0 0 0-.88 2.127c0 .795.315 1.551.88 2.116.567.567 1.333.89 2.126.89.79 0 1.548-.321 2.116-.89l5.48-5.48a.75.75 0 0 1 1.061 1.06l-5.48 5.48a4.492 4.492 0 0 1-3.177 1.33c-1.2 0-2.345-.487-3.187-1.33a4.483 4.483 0 0 1-1.32-3.177c0-1.195.475-2.341 1.32-3.186l5.83-5.83a3.25 3.25 0 0 1 5.553 2.297c0 .863-.343 1.691-.953 2.301L7.439 12.39c-.375.377-.884.59-1.416.593a1.998 1.998 0 0 1-1.412-.585 2.002 2.002 0 0 1 0-2.828l5.48-5.48a.75.75 0 0 1 1.06 1.06l-5.48 5.48a.5.5 0 0 0 0 .707.499.499 0 0 0 .707 0l5.48-5.48c.33-.33.513-.772.513-1.236a1.75 1.75 0 0 0-.513-1.24Z"/></svg>',
  link: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="m7.775 3.275 1.25-1.25a3.5 3.5 0 1 1 4.95 4.95l-2.5 2.5a3.5 3.5 0 0 1-4.95 0 .751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018 1.998 1.998 0 0 0 2.83 0l2.5-2.5a2.002 2.002 0 0 0-2.83-2.83l-1.25 1.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042Zm-4.69 9.64a1.998 1.998 0 0 0 2.83 0l1.25-1.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042l-1.25 1.25a3.5 3.5 0 1 1-4.95-4.95l2.5-2.5a3.5 3.5 0 0 1 4.95 0 .751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018 1.998 1.998 0 0 0-2.83 0l-2.5 2.5a1.998 1.998 0 0 0 0 2.83Z"/></svg>',
  file: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z"/></svg>',
  drive: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M5.6 1.5h4.8l4.9 8.4-2.4 4.1H3.1L.7 9.9Zm.9 1.5L2.4 9.9h3.3L9.6 3Zm4.6.8L8.8 7l2.9 4.9h1.9l.8-1.4Zm-2.9 5.7L6.4 12.5h5.5L10 9.5Z"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/></svg>',
  mail: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M1.75 2h12.5c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 14H1.75A1.75 1.75 0 0 1 0 12.25v-8.5C0 2.784.784 2 1.75 2ZM1.5 12.251c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V5.809L8.38 9.397a.75.75 0 0 1-.76 0L1.5 5.809v6.442Zm13-8.181v-.32a.25.25 0 0 0-.25-.25H1.75a.25.25 0 0 0-.25.25v.32L8 7.88Z"/></svg>',
  phone: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M1.5 3.75C1.5 2.784 2.284 2 3.25 2h1.522a1.75 1.75 0 0 1 1.682 1.268l.477 1.67a1.75 1.75 0 0 1-.538 1.82l-.684.586a.25.25 0 0 0-.066.287 7.034 7.034 0 0 0 3.226 3.226.25.25 0 0 0 .287-.066l.585-.684a1.75 1.75 0 0 1 1.82-.538l1.67.477A1.75 1.75 0 0 1 14.5 11.73v1.52A1.75 1.75 0 0 1 12.75 15h-.25C6.425 15 1.5 10.075 1.5 4v-.25Z"/></svg>',
  back: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M7.78 12.53a.75.75 0 0 1-1.06 0L2.47 8.28a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042L4.81 7h7.44a.75.75 0 0 1 0 1.5H4.81l2.97 2.97a.75.75 0 0 1 0 1.06Z"/></svg>',
};

const fmtKB = (b) => (b >= 1024 * 1024 ? (b / 1024 / 1024).toLocaleString("it-IT", { maximumFractionDigits: 1 }) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
const fmtOre = (n) => Number(n || 0).toLocaleString("it-IT", { maximumFractionDigits: 2 });
const stessa = (a, b) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();
const labelStato = (s) => { const st = STATI[s] || STATI.attiva; return `<span class="Label ${st.cls}">${st.label}</span>`; };

function contattoHtml(c) {
  if (!c || !(c.nome || c.email || c.telefono)) return "";
  return `<div class="contatto">
    <div><strong>${esc(c.nome || "—")}</strong>${c.ruolo ? ` <span class="text-muted">· ${esc(c.ruolo)}</span>` : ""}</div>
    ${c.email ? `<div class="contatto-riga">${ic.mail}<a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>` : ""}
    ${c.telefono ? `<div class="contatto-riga">${ic.phone}<a href="tel:${esc(c.telefono.replace(/\s/g, ""))}">${esc(c.telefono)}</a></div>` : ""}
  </div>`;
}

export default {
  id: "commesse",
  title: "Commesse",
  icon: ic.briefcase,

  async render(root, { store, params }) {
    const [commesse, todo, presenze] = await Promise.all([
      caricaCommesseComplete(store),
      store.list("todo").catch(() => []),
      store.list("presenze").catch(() => []),
    ]);
    const statistiche = (nome) => ({
      ore: presenze.filter((p) => stessa(p.commessa, nome)).reduce((s, p) => s + (Number(p.ore) || 0), 0),
      todoAperti: todo.filter((t) => !t.fatto && t.titolo && stessa(t.commessa, nome)),
    });

    const chiave = params.get("c");
    const modo = params.get("modo"); // "nuova" | "modifica"
    if (modo === "nuova") return await renderForm(null);
    const sel = chiave && commesse.find((c) => c.id === chiave);
    if (sel && modo === "modifica") return await renderForm(sel);
    if (sel) return renderDettaglio(sel);
    if (chiave) { // link a una commessa eliminata o rinominata
      flash("Questa commessa non c'è più: forse è stata eliminata o rinominata.", "warn", 4500);
      history.replaceState(history.state, "", "#/commesse");
    }
    return renderElenco();

    /* ---------- Elenco ---------- */
    function renderElenco() {
      root.appendChild(h(`
        <div class="pagina-stretta">
          ${titoloPagina("Commesse", ic.briefcase, '<a class="btn btn-primary" href="#/commesse?modo=nuova">Nuova commessa</a>')}
          <div class="row" style="margin-bottom:16px">
            <input class="form-control" id="c-cerca" placeholder="Cerca per codice, cliente o referente" style="max-width:360px">
            <span class="spacer"></span>
            <select class="form-control" id="c-stato" style="width:auto"><option value="">Tutti gli stati</option>
              ${Object.entries(STATI).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select>
          </div>
          <div class="Box" id="c-lista"></div>
        </div>`));
      const lista = root.querySelector("#c-lista");
      const disegna = () => {
        const q = root.querySelector("#c-cerca").value.trim().toLowerCase();
        const st = root.querySelector("#c-stato").value;
        const vis = commesse.filter((c) => (!st || (c.stato || "attiva") === st) &&
          (!q || [c.nome, c.cliente, c.referente?.nome].some((x) => (x || "").toLowerCase().includes(q))));
        if (!vis.length) {
          lista.innerHTML = `<div class="blankslate"><span class="text-muted">${ic.briefcase}</span>
            <h3>${commesse.length ? "Nessuna commessa trovata" : "Nessuna commessa"}</h3>
            <p>${commesse.length ? "Prova a cambiare la ricerca." : "Crea la prima commessa per tenere insieme referente, contatti, note e allegati."}</p></div>`;
          return;
        }
        lista.innerHTML = vis.map((c) => {
          const s = statistiche(c.nome);
          const nAll = Object.keys(c.allegati || {}).length;
          return `<a class="commessa-row" href="#/commesse?c=${encodeURIComponent(c.id)}">
            <div class="commessa-main">
              <div class="row" style="gap:8px"><span class="commessa-nome">${esc(c.nome)}</span>${labelStato(c.stato)}</div>
              <div class="text-small text-muted">${[c.cliente, c.referente?.nome && "Referente: " + c.referente.nome].filter(Boolean).map(esc).join(" · ") || "Nessun dettaglio"}</div>
            </div>
            <div class="commessa-meta text-small text-muted">
              <span title="Ore registrate nel timesheet">${fmtOre(s.ore)} h</span>
              <span title="To-do aperti">${s.todoAperti.length} to-do</span>
              <span title="Allegati">${ic.paperclip} ${nAll}</span>
            </div>
          </a>`;
        }).join("");
      };
      root.querySelector("#c-cerca").addEventListener("input", disegna);
      root.querySelector("#c-stato").addEventListener("change", disegna);
      disegna();
    }

    /* ---------- Dettaglio ---------- */
    function renderDettaglio(c) {
      const s = statistiche(c.nome);
      const contatti = (c.contatti || []).map(contattoHtml).filter(Boolean);
      root.appendChild(h(`
        <div class="pagina-stretta">
          <a href="#/commesse" class="text-small">${ic.back} Tutte le commesse</a>
          <div class="Subhead" style="margin-top:8px">
            <h2 class="Subhead-heading">${esc(c.nome)}</h2>${labelStato(c.stato)}
            <span class="spacer"></span>
            <a class="btn" href="#/commesse?c=${encodeURIComponent(c.id)}&modo=modifica">Modifica</a>
          </div>
          ${c.cliente ? `<p class="text-muted" style="margin:-8px 0 16px">Cliente: ${esc(c.cliente)}</p>` : ""}
          <div class="layout layout-right">
            <section class="stack">
              <div class="Box">
                <div class="Box-header"><span class="Box-title">${ic.note} Note</span></div>
                <div class="Box-body commessa-note">${c.note ? esc(c.note) : '<span class="text-muted">Nessuna nota. Aggiungile da Modifica.</span>'}</div>
              </div>
              <div class="Box">
                <div class="Box-header"><span class="Box-title">${ic.paperclip} Allegati</span><span class="Counter" id="a-count">${Object.keys(c.allegati || {}).length}</span>
                  <span class="spacer"></span>
                  <button class="btn btn-sm" id="a-link">${ic.link} Aggiungi link</button>
                  <button class="btn btn-sm" id="a-carica">${ic.file} <span id="a-carica-lbl">Carica file</span></button>
                  <input type="file" id="a-file" hidden>
                </div>
                <form class="Box-body hidden" id="a-form-link">
                  <div class="row">
                    <input class="form-control" name="nome" placeholder="Nome (es. Offerta firmata)" style="flex:1 1 180px">
                    <input class="form-control" name="url" type="url" placeholder="https://… (Drive, OneDrive, SharePoint…)" required style="flex:2 1 260px">
                    <button class="btn btn-primary" type="submit">Aggiungi</button>
                  </div>
                </form>
                <div id="a-lista"></div>
              </div>
              <div class="Box">
                <div class="Box-header"><span class="Box-title">To-do aperti</span><span class="Counter">${s.todoAperti.length}</span>
                  <span class="spacer"></span><a class="text-small" href="#/todo">Apri To-do</a></div>
                ${s.todoAperti.length ? s.todoAperti.map((t) => `<div class="Box-row">${esc(t.titolo)}${t.scadenza ? ` <span class="Label Label--secondary">${new Date(t.scadenza + "T00:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "short" })}</span>` : ""}</div>`).join("")
                  : '<div class="Box-body text-muted">Nessuna attività aperta.</div>'}
              </div>
            </section>
            <aside class="stack">
              <div>
                <h3 class="side-h">${ic.person} Referente</h3>
                ${contattoHtml(c.referente) || '<p class="text-muted text-small">Non indicato.</p>'}
              </div>
              <div>
                <h3 class="side-h">${ic.people} Contatti <span class="Counter">${contatti.length}</span></h3>
                ${contatti.join("") || '<p class="text-muted text-small">Nessun contatto.</p>'}
              </div>
              <div>
                <h3 class="side-h">Riepilogo</h3>
                <ul class="side-list">
                  <li><span class="text-muted">Ore registrate</span><strong>${fmtOre(s.ore)}</strong></li>
                  <li><span class="text-muted">To-do aperti</span><strong>${s.todoAperti.length}</strong></li>
                </ul>
              </div>
            </aside>
          </div>
        </div>`));

      // Fasi e avanzamento (core/fasi-commessa.js) in cima alla colonna principale
      const fasiBox = riquadroFasi({ store, c, oreUsate: s.ore, oggi: oggiIso() });
      root.querySelector(".layout > section.stack").prepend(fasiBox);
      if (params.get("fasi")) requestAnimationFrame(() => fasiBox.scrollIntoView({ block: "start" }));

      const allegati = { ...(c.allegati || {}) };
      const disegnaAllegati = () => {
        const voci = Object.entries(allegati).sort((a, b) => (b[1].creato || 0) - (a[1].creato || 0));
        root.querySelector("#a-count").textContent = voci.length;
        aggiornaPulsanteCarica();
        root.querySelector("#a-lista").innerHTML = voci.length ? voci.map(([id, a]) => `
          <div class="Box-row allegato" data-id="${esc(id)}">
            <span class="text-muted">${a.driveId ? ic.drive : a.url ? ic.link : ic.file}</span>
            ${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.nome)}</a>` : `<a href="#" class="a-scarica">${esc(a.nome)}</a>`}
            <span class="text-small text-muted">${a.driveId ? "Google Drive · " + fmtKB(a.dimensione || 0) : a.url ? esc(new URL(a.url).hostname) : fmtKB(a.dimensione || 0)}</span>
            <span class="spacer"></span>
            <button class="btn btn-sm btn-invisible btn-icon a-elimina" title="Elimina" aria-label="Elimina">${ic.trash}</button>
          </div>`).join("") : `<div class="Box-body text-muted">Nessun allegato. ${usaDrive ? "Carica un file: finisce nel tuo Google Drive, nella cartella GS Hub / " + esc(c.nome) + "." : "Carica un file piccolo (max 700 KB)"} Oppure aggiungi il link a un file che hai già online.</div>`;
      };
      const salvaAllegati = () => store.update(COLL_COMMESSE, c.id, { allegati });

      root.querySelector("#a-link").addEventListener("click", () => {
        const f = root.querySelector("#a-form-link");
        f.classList.toggle("hidden");
        f.elements.nome.focus();
      });
      root.querySelector("#a-form-link").addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target;
        let url = f.elements.url.value.trim();
        try { url = new URL(url).href; } catch { flash("Link non valido.", "error"); return; }
        const id = nuovoId();
        allegati[id] = { nome: f.elements.nome.value.trim() || new URL(url).hostname, url, creato: Date.now() };
        try { await salvaAllegati(); f.reset(); f.classList.add("hidden"); disegnaAllegati(); flash("Link aggiunto.", "success"); }
        catch (err) { delete allegati[id]; flash("Errore: " + (err.code || err.message), "error"); }
      });
      // Con Firebase i file vanno su Google Drive; in modalità locale restano nel database (max 700 KB)
      const usaDrive = typeof store.collegaDrive === "function";
      function aggiornaPulsanteCarica() {
        const lbl = root.querySelector("#a-carica-lbl");
        if (!lbl) return;
        lbl.textContent = !usaDrive ? "Carica file" : store.driveTokenSalvato() || store.driveCollegato?.() ? "Carica su Drive" : "Collega Drive e carica";
      }
      root.querySelector("#a-carica").addEventListener("click", async () => {
        const input = root.querySelector("#a-file");
        if (!usaDrive || store.driveTokenSalvato()) { input.click(); return; }
        // Drive collegato ma accesso da rinnovare: si sceglie il file e intanto si rinnova (popup che si chiude da solo)
        if (store.driveCollegato?.()) { input.click(); store.preparaDrive(); return; }
        try {
          await store.collegaDrive();
          aggiornaPulsanteCarica();
          flash("Google Drive collegato. Scegli il file da caricare.", "success");
          input.click(); // alcuni browser lo bloccano dopo il popup: in quel caso basta ricliccare
        } catch (err) {
          if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request")
            flash("Collegamento a Drive non riuscito: " + (err.code || err.message), "error", 7000);
        }
      });

      async function caricaSuDrive(file) {
        const id = nuovoId();
        const riga = h(`<div class="Box-row allegato"><span class="text-muted">${ic.drive}</span><span>${esc(file.name)}</span>
          <span class="text-small text-muted a-progress">Caricamento su Drive… 0%</span></div>`);
        root.querySelector("#a-lista").prepend(riga);
        try {
          const token = store.driveTokenSalvato() || await store.attendiDrive?.();
          if (!token) throw new DriveScaduto();
          const cartella = await cartellaCommessa(token, c.nome, c.driveCartella);
          if (cartella !== c.driveCartella) { c.driveCartella = cartella; await store.update(COLL_COMMESSE, c.id, { driveCartella: cartella }); }
          const f = await caricaFile(token, file, cartella, (p) => { riga.querySelector(".a-progress").textContent = `Caricamento su Drive… ${Math.round(p * 100)}%`; });
          allegati[id] = { nome: f.name, url: f.webViewLink, driveId: f.id, dimensione: Number(f.size) || file.size, tipo: file.type, creato: Date.now() };
          await salvaAllegati();
          flash("File caricato su Google Drive.", "success");
        } catch (err) {
          delete allegati[id];
          if (err instanceof DriveScaduto) { store.dimenticaDrive(); flash(err instanceof DrivePermesso ? `Manca il permesso per Drive: premi "Collega Drive e carica"; ${MSG_PERMESSO}.` : "L'accesso a Drive è scaduto: premi \"Collega Drive e carica\" e riprova.", "warn", 9000); }
          else flash("Caricamento non riuscito: " + err.message, "error", 7000);
        }
        disegnaAllegati();
      }

      root.querySelector("#a-file").addEventListener("change", async (e) => {
        const file = e.target.files[0];
        e.target.value = "";
        if (!file) return;
        if (usaDrive) return caricaSuDrive(file);
        if (file.size > MAX_FILE) {
          flash(`"${file.name}" pesa ${fmtKB(file.size)}: il limite è 700 KB. Per file più grandi usa "Aggiungi link".`, "warn", 7000);
          return;
        }
        const dati = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(file); });
        const id = nuovoId();
        try {
          await store.set(COLL_FILE, id, { nome: file.name, tipo: file.type, dimensione: file.size, dati, commessa: c.id });
          allegati[id] = { nome: file.name, tipo: file.type, dimensione: file.size, creato: Date.now() };
          await salvaAllegati();
          disegnaAllegati();
          flash("File caricato.", "success");
        } catch (err) { delete allegati[id]; flash("Errore di caricamento: " + (err.code || err.message), "error", 6000); }
      });
      root.querySelector("#a-lista").addEventListener("click", async (e) => {
        const riga = e.target.closest(".allegato");
        if (!riga) return;
        const id = riga.dataset.id;
        if (e.target.closest(".a-scarica")) {
          e.preventDefault();
          let f;
          try { f = await store.get(COLL_FILE, id); } catch (err) { return flash(err.rete ? "Serve la connessione per scaricare questo file." : "Errore: " + (err.code || err.message), "error"); }
          if (!f?.dati) return flash("File non trovato.", "error");
          const a = document.createElement("a");
          a.href = f.dati; a.download = f.nome; a.click();
        } else if (e.target.closest(".a-elimina")) {
          const vecchio = allegati[id];
          delete allegati[id];
          try {
            const file = !vecchio.url ? await store.get(COLL_FILE, id) : null;
            await salvaAllegati();
            if (file) await store.remove(COLL_FILE, id);
            disegnaAllegati();
            annullabile(`Allegato eliminato: ${vecchio.nome}`, async () => {
              if (file) { const { id: _, ...f } = file; await store.set(COLL_FILE, id, f); }
              allegati[id] = vecchio; await salvaAllegati(); disegnaAllegati();
            }, {
              // Il file su Drive va nel cestino solo quando non si può più annullare
              definitivo: async () => {
                if (!vecchio.driveId) return;
                const token = store.driveTokenSalvato?.();
                try { if (!token) throw new DriveScaduto(); await cestinaFile(token, vecchio.driveId); flash("File spostato nel cestino di Drive.", "info", 2500); }
                catch { flash("Il file resta nel tuo Drive.", "info", 2500); }
              },
            });
          } catch (err) { allegati[id] = vecchio; flash("Errore: " + (err.code || err.message), "error"); }
        }
      });
      disegnaAllegati();
    }

    /* ---------- Crea / modifica ---------- */
    async function renderForm(c) {
      const nuova = !c;
      c = c || { nome: "", cliente: "", stato: "attiva", referente: {}, contatti: [], note: "" };
      // Bozza: le modifiche non salvate restano sul dispositivo finché non premi Salva, Annulla o Elimina (core/bozze.js)
      const chiave = chiaveBozza(store, nuova ? "commessa-nuova" : `commessa:${c.id}`);
      const ripresa = await leggiBozza(chiave);
      const originale = c;
      if (ripresa) c = { ...c, ...ripresa };
      const campiPersona = (pref, p = {}) => `
        <div class="form-group"><label>Nome</label><input class="form-control" name="${pref}nome" value="${esc(p.nome)}"></div>
        <div class="form-group"><label>Ruolo</label><input class="form-control" name="${pref}ruolo" value="${esc(p.ruolo)}"></div>
        <div class="form-group"><label>Email</label><input class="form-control" type="email" name="${pref}email" value="${esc(p.email)}"></div>
        <div class="form-group"><label>Telefono</label><input class="form-control" type="tel" name="${pref}telefono" value="${esc(p.telefono)}"></div>`;
      const rigaContatto = (p = {}) => `<div class="contatto-edit">${campiPersona("ct_", p)}
        <button type="button" class="btn btn-sm btn-invisible btn-icon c-rimuovi" title="Rimuovi contatto" aria-label="Rimuovi contatto">${ic.trash}</button></div>`;

      root.appendChild(h(`
        <div class="pagina-stretta">
          <a href="${nuova ? "#/commesse" : `#/commesse?c=${encodeURIComponent(c.id)}`}" class="text-small">${ic.back} ${nuova ? "Tutte le commesse" : esc(originale.nome)}</a>
          <div class="Subhead" style="margin-top:8px"><h2 class="Subhead-heading">${nuova ? "Nuova commessa" : "Modifica commessa"}</h2></div>
          <form id="c-form" class="profilo-form">
            <h3 class="form-section">Dati generali</h3>
            <div class="form-group"><label for="c-nome">Codice commessa *</label><input class="form-control" id="c-nome" name="nome" value="${esc(c.nome)}" required></div>
            <div class="form-group"><label for="c-cliente">Cliente</label><input class="form-control" id="c-cliente" name="cliente" value="${esc(c.cliente)}"></div>
            <div class="form-group"><label for="c-stato-f">Stato</label><select class="form-control" id="c-stato-f" name="stato">
              ${Object.entries(STATI).map(([k, v]) => `<option value="${k}" ${k === (c.stato || "attiva") ? "selected" : ""}>${v.label}</option>`).join("")}</select></div>
            <h3 class="form-section">Referente</h3>
            ${campiPersona("ref_", c.referente || {})}
            <h3 class="form-section">Contatti</h3>
            <div id="c-contatti" class="span-2">${(c.contatti || []).map(rigaContatto).join("")}</div>
            <div class="span-2"><button type="button" class="btn btn-sm" id="c-aggiungi-contatto">+ Aggiungi contatto</button></div>
            <h3 class="form-section">Note</h3>
            <div class="form-group span-2"><textarea class="form-control" name="note" rows="6" placeholder="Accordi, indirizzi, riferimenti d'ordine…">${esc(c.note)}</textarea></div>
            <div class="row"><button class="btn btn-primary" type="submit">${nuova ? "Crea commessa" : "Salva modifiche"}</button>
              <a class="btn" href="${nuova ? "#/commesse" : `#/commesse?c=${encodeURIComponent(c.id)}`}">Annulla</a></div>
          </form>
          ${nuova ? "" : `
          <div class="Box danger-zone">
            <div class="Box-row row">
              <div><strong>Elimina questa commessa</strong><div class="text-small text-muted">Cancella la scheda. Le ore e i to-do già registrati restano, con il codice della commessa; i file caricati su Drive restano nella cartella GS Hub.</div></div>
              <span class="spacer"></span>
              <button class="btn btn-danger" id="c-elimina">Elimina commessa</button>
            </div>
          </div>`}
        </div>`));

      const form = root.querySelector("#c-form");
      // campi del modulo come vanno salvati (contatti vuoti esclusi)
      const leggiCampi = () => {
        const v = (n) => (form.elements[n]?.value || "").trim();
        const contatti = [...root.querySelectorAll(".contatto-edit")].map((r) => {
          const g = (n) => r.querySelector(`[name="${n}"]`).value.trim();
          return { nome: g("ct_nome"), ruolo: g("ct_ruolo"), email: g("ct_email"), telefono: g("ct_telefono") };
        }).filter((p) => p.nome || p.email || p.telefono);
        return { nome: v("nome"), cliente: v("cliente"), stato: v("stato") || "attiva", note: form.elements.note.value.trim(),
          referente: { nome: v("ref_nome"), ruolo: v("ref_ruolo"), email: v("ref_email"), telefono: v("ref_telefono") }, contatti };
      };
      const bozza = salvataggioBozza(chiave, leggiCampi);
      const scarta = () => { bozza.annulla(); cancellaBozza(chiave); };
      form.addEventListener("input", () => bozza.salva());
      form.addEventListener("change", () => bozza.salva());
      form.addEventListener("click", (e) => { if (e.target.closest(".c-rimuovi, #c-aggiungi-contatto")) bozza.salva(); });
      if (ripresa) flash(nuova ? "Ho ripreso la commessa che stavi creando." : "Ho ripreso le modifiche non salvate di questa commessa.", "info", 5000);
      // "Annulla" e il link in alto tornano indietro alla pagina da cui sei venuto, senza aggiungere passi
      root.querySelectorAll('.pagina-stretta > a.text-small, #c-form a.btn').forEach((a) => a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        scarta(); // Annulla: le modifiche non salvate si buttano
        indietroA(a.getAttribute("href"));
      }));
      root.querySelector("#c-aggiungi-contatto").addEventListener("click", () => {
        root.querySelector("#c-contatti").insertAdjacentHTML("beforeend", rigaContatto());
        root.querySelector("#c-contatti .contatto-edit:last-child input").focus();
      });
      root.querySelector("#c-contatti").addEventListener("click", (e) => {
        if (e.target.closest(".c-rimuovi")) e.target.closest(".contatto-edit").remove();
      });

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const v = (n) => (form.elements[n]?.value || "").trim();
        const nome = v("nome");
        if (!nome) return flash("Il codice della commessa è obbligatorio.", "error");
        const altra = commesse.find((x) => stessa(x.nome, nome) && (!c.id || x.id !== c.id));
        if (altra) return flash(`Esiste già una commessa "${altra.nome}".`, "error");
        const dati = { ...leggiCampi(), nome, allegati: originale.allegati || {}, creato: originale.creato || Date.now() };
        const btn = form.querySelector("button[type=submit]");
        btn.disabled = true;
        try {
          let id;
          if (nuova) { id = chiaveCommessa(nome); await store.set(COLL_COMMESSE, id, dati); }
          else if (!stessa(originale.nome, nome)) id = await rinominaCommessa(store, originale.nome, dati);
          else { id = c.id; await store.update(COLL_COMMESSE, id, { ...dati, nome }); }
          scarta();
          flash(nuova ? "Commessa creata." : "Modifiche salvate.", "success");
          // la scheda prende il posto del modulo nella cronologia: Indietro non riapre il modulo (core/navigazione.js)
          const scheda = `#/commesse?c=${encodeURIComponent(id)}`;
          indietroA(nuova ? scheda : `#/commesse?c=${encodeURIComponent(c.id)}`, scheda);
        } catch (err) {
          console.error(err);
          flash("Errore di salvataggio: " + (err.code || err.message), "error", 6000);
          btn.disabled = false;
        }
      });

      const del = root.querySelector("#c-elimina");
      del?.addEventListener("click", async () => {
        if (del.dataset.conferma !== "1") {
          del.dataset.conferma = "1";
          del.textContent = "Conferma: elimina definitivamente";
          del.classList.add("btn-danger-confirm");
          return;
        }
        try {
          for (const [id, a] of Object.entries(c.allegati || {})) if (!a.url) await store.remove(COLL_FILE, id);
          await store.remove(COLL_COMMESSE, c.id);
          scarta();
          flash(`Commessa eliminata: ${originale.nome}`);
          indietroA(`#/commesse?c=${encodeURIComponent(c.id)}`, "#/commesse"); // la scheda eliminata esce dalla cronologia
        } catch (err) { flash("Errore: " + (err.code || err.message), "error"); }
      });
      return () => bozza.subito(); // uscendo dalla pagina si salva subito l'ultima modifica
    }
  },
};
