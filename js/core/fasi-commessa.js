// Riquadro "Fasi e avanzamento" nella scheda della commessa (modulo Commesse).
// Lo stato di una fase cambia con un tocco (da fare → in corso → fatta); "Modifica" apre la tabella
// per nome, data prevista e ore previste. Le ore usate vengono dal Timesheet (core/avanzamento.js).

import { h, esc, flash, annullabile } from "./ui.js";
import { COLL_COMMESSE } from "./commesse.js";
import {
  caricaModello, nuoveFasiDaModello, situazione, STATI_FASE, PROSSIMO_STATO, htmlBarra, htmlOre, htmlStatoFase, quando, fmtGiorno, fmtOreBreve,
} from "./avanzamento.js";

const ICONA = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M4.75 7a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-4.5ZM5 4.75A.75.75 0 0 1 5.75 4h5.5a.75.75 0 0 1 0 1.5h-5.5A.75.75 0 0 1 5 4.75ZM6.75 10a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-4.5Z"/><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v12.5A1.75 1.75 0 0 1 14.25 16H1.75A1.75 1.75 0 0 1 0 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V1.75a.25.25 0 0 0-.25-.25Z"/></svg>';
const icTrash = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/></svg>';
const icSu = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M3.22 10.53a.749.749 0 0 1 0-1.06l4.25-4.25a.749.749 0 0 1 1.06 0l4.25 4.25a.749.749 0 1 1-1.06 1.06L8 6.811 4.28 10.53a.749.749 0 0 1-1.06 0Z"/></svg>';

/** Crea il riquadro. c = scheda commessa (viene aggiornata), oreUsate = ore del Timesheet, oggi = AAAA-MM-GG. */
export function riquadroFasi({ store, c, oreUsate, oggi }) {
  const box = h(`<div class="Box Fasi" id="fasi"></div>`);
  let modifica = false;
  const salva = (fasi) => store.update(COLL_COMMESSE, c.id, { fasi });

  function disegna() {
    const s = situazione(c, oreUsate, oggi);
    if (modifica) return disegnaModifica();
    if (!s.fasi.length) {
      box.innerHTML = `
        <div class="Box-header"><span class="Box-title">${ICONA} Fasi e avanzamento</span></div>
        <div class="Box-body Fasi-vuoto">
          <p class="text-muted" style="margin:0 0 12px">Dividi la commessa in fasi con data e ore previste: l'avanzamento si calcola da solo e le ore si confrontano con il Timesheet (${fmtOreBreve(oreUsate)}h registrate finora).</p>
          <div class="row"><button class="btn btn-primary btn-sm" data-az="modello">Usa il modello</button><button class="btn btn-sm" data-az="vuote">Parti da zero</button></div>
        </div>`;
      return;
    }
    box.innerHTML = `
      <div class="Box-header"><span class="Box-title">${ICONA} Fasi e avanzamento</span>
        ${s.livello !== "ok" && !s.finita ? `<span class="Label ${s.livello === "critico" ? "Label--danger" : "Label--attention"}">${esc(s.motivi[0])}</span>` : s.finita ? '<span class="Label Label--success">Completata</span>' : ""}
        <span class="spacer"></span><button class="btn btn-sm" data-az="modifica">Modifica</button></div>
      <div class="Fasi-sintesi">
        <div class="Fasi-num"><span class="Fasi-perc">${s.perc}%</span><span class="text-small text-muted">${s.fasi.filter((f) => f.stato === "fatta").length} di ${s.fasi.length} fasi fatte</span></div>
        ${htmlBarra(s.perc, s.finita ? "finita" : s.livello)}
        <div class="Fasi-ore"><span class="text-small text-muted">Ore dal Timesheet</span>${htmlOre(s)}
          ${s.orePreviste ? htmlBarra(Math.round(s.usoOre * 100), s.oreUsate > s.orePreviste ? "critico" : s.usoOre >= 0.9 ? "attenzione" : "ore") : ""}</div>
      </div>
      <ol class="Fasi-lista">
        ${s.fasi.map((f, i) => {
          const tardi = f.stato !== "fatta" && f.scadenza && f.scadenza < oggi;
          return `<li class="Fase ${STATI_FASE[f.stato]?.cls || "is-dafare"} ${tardi ? "is-tardi" : ""}" data-i="${i}">
            <button type="button" class="Fase-tasto" data-az="stato" title="Tocca per passare a “${STATI_FASE[PROSSIMO_STATO[f.stato || "dafare"]].label}”" aria-label="${esc(f.nome)}: ${STATI_FASE[f.stato || "dafare"].label}. Cambia stato"><span class="Fase-pallino"></span></button>
            <span class="Fase-nome">${esc(f.nome)}</span>
            ${htmlStatoFase(f.stato)}
            <span class="Fase-data ${tardi ? "is-critico" : ""}">${f.scadenza ? `${esc(fmtGiorno(f.scadenza))}${f.stato !== "fatta" ? `<span class="Fase-quando"> · ${esc(quando(f.scadenza, oggi))}</span>` : ""}` : '<span class="text-muted">senza data</span>'}</span>
            <span class="Fase-ore text-muted">${f.ore ? `${fmtOreBreve(f.ore)}h` : ""}</span>
          </li>`;
        }).join("")}
      </ol>`;
  }

  function disegnaModifica() {
    const riga = (f = {}) => `<div class="FaseEd" data-id="${esc(f.id || "")}">
      <button type="button" class="btn btn-sm btn-invisible btn-icon" data-az="su" title="Sposta su" aria-label="Sposta su">${icSu}</button>
      <input class="form-control form-control-sm" name="nome" value="${esc(f.nome)}" placeholder="Nome fase" aria-label="Nome fase">
      <select class="form-control form-control-sm" name="stato" aria-label="Stato">${Object.entries(STATI_FASE).map(([k, v]) => `<option value="${k}" ${k === (f.stato || "dafare") ? "selected" : ""}>${v.label}</option>`).join("")}</select>
      <input class="form-control form-control-sm" name="scadenza" type="date" value="${esc(f.scadenza)}" aria-label="Data prevista">
      <input class="form-control form-control-sm" name="ore" inputmode="decimal" value="${f.ore || ""}" placeholder="Ore" aria-label="Ore previste">
      <button type="button" class="btn btn-sm btn-invisible btn-icon" data-az="togli" title="Togli la fase" aria-label="Togli la fase">${icTrash}</button>
    </div>`;
    box.innerHTML = `
      <div class="Box-header"><span class="Box-title">${ICONA} Modifica fasi</span></div>
      <form class="Box-body" id="fasi-form">
        <div class="FaseEd FaseEd-testa" aria-hidden="true"><span></span><span>Fase</span><span>Stato</span><span>Data prevista</span><span>Ore</span><span></span></div>
        <div class="FaseEd-lista">${(c.fasi || []).map(riga).join("")}</div>
        <div class="row" style="margin-top:12px">
          <button type="button" class="btn btn-sm" data-az="aggiungi">+ Aggiungi fase</button><span class="spacer"></span>
          <button type="button" class="btn btn-sm" data-az="annulla">Annulla</button>
          <button type="submit" class="btn btn-sm btn-primary">Salva fasi</button>
        </div>
      </form>`;
    box.querySelector("#fasi-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fasi = [...box.querySelectorAll(".FaseEd-lista .FaseEd")].map((r, i) => {
        const v = (n) => r.querySelector(`[name=${n}]`).value.trim();
        return { id: r.dataset.id || Date.now().toString(36) + i, nome: v("nome"), stato: v("stato"), scadenza: v("scadenza"), ore: Number(v("ore").replace(",", ".")) || 0 };
      }).filter((f) => f.nome);
      try { await salva(fasi); c.fasi = fasi; modifica = false; disegna(); flash("Fasi salvate.", "success"); }
      catch (err) { flash("Errore: " + (err.code || err.message), "error"); }
    });
    box._riga = riga;
  }

  box.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-az]");
    if (!b) return;
    const az = b.dataset.az;
    if (az === "modifica") { modifica = true; return disegna(); }
    if (az === "annulla") { modifica = false; return disegna(); }
    if (az === "aggiungi") { box.querySelector(".FaseEd-lista").insertAdjacentHTML("beforeend", box._riga()); box.querySelector(".FaseEd-lista .FaseEd:last-child [name=nome]").focus(); return; }
    if (az === "togli") return b.closest(".FaseEd").remove();
    if (az === "su") { const r = b.closest(".FaseEd"); r.previousElementSibling?.before(r); return; }
    if (az === "modello" || az === "vuote") {
      const fasi = az === "modello" ? nuoveFasiDaModello(await caricaModello(store)) : [];
      if (az === "vuote") { c.fasi = []; modifica = true; disegna(); box.querySelector("[data-az=aggiungi]").click(); return; }
      try { await salva(fasi); c.fasi = fasi; modifica = true; disegna(); flash("Fasi del modello aggiunte: metti le date e salva.", "info", 4000); }
      catch (err) { flash("Errore: " + (err.code || err.message), "error"); }
      return;
    }
    if (az === "stato") {
      const i = Number(b.closest("[data-i]").dataset.i);
      const fasi = c.fasi.map((f) => ({ ...f }));
      const prima = fasi[i].stato || "dafare";
      fasi[i].stato = PROSSIMO_STATO[prima];
      try {
        await salva(fasi); c.fasi = fasi; disegna();
        annullabile(`${fasi[i].nome}: ${STATI_FASE[fasi[i].stato].label}`, async () => {
          const indietro = c.fasi.map((f) => ({ ...f })); indietro[i].stato = prima; await salva(indietro); c.fasi = indietro; disegna();
        }, { ms: 4000 });
      } catch (err) { flash("Errore: " + (err.code || err.message), "error"); }
    }
  });

  disegna();
  return box;
}
