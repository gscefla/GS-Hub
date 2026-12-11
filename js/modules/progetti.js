// Pagina "Avanzamento": vista d'insieme delle commesse con le fasi (avanzamento, prossima scadenza,
// ore del Timesheet contro le ore previste) e il modello delle fasi. Le fasi si modificano nella
// scheda della commessa (core/fasi-commessa.js). Calcoli in core/avanzamento.js.

import { h, esc, flash, titoloPagina } from "../core/ui.js";
import { COLL_COMMESSE, caricaCommesseComplete } from "../core/commesse.js";
import { oggiIso } from "./presenze.js";
import {
  caricaModello, salvaModello, orePerCommessa, situazione, htmlBarra, htmlOre, quando, fmtGiorno, fmtOreBreve, nuoveFasiDaModello,
} from "../core/avanzamento.js";

export const ICONA_AVANZAMENTO = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M4.75 7a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-4.5ZM5 4.75A.75.75 0 0 1 5.75 4h5.5a.75.75 0 0 1 0 1.5h-5.5A.75.75 0 0 1 5 4.75ZM6.75 10a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-4.5Z"/><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v12.5A1.75 1.75 0 0 1 14.25 16H1.75A1.75 1.75 0 0 1 0 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V1.75a.25.25 0 0 0-.25-.25Z"/></svg>';
const icTrash = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/></svg>';

export default {
  id: "progetti",
  title: "Avanzamento",
  icon: ICONA_AVANZAMENTO,

  async render(root, { store, params }) {
    const oggi = oggiIso();
    const [commesse, presenze, modello] = await Promise.all([
      caricaCommesseComplete(store),
      store.list("presenze").catch(() => []),
      caricaModello(store),
    ]);
    const ore = orePerCommessa(presenze);
    let filtro = params.get("filtro") || "attive";

    root.appendChild(h(`
      <div class="pagina-stretta">
        ${titoloPagina("Avanzamento", ICONA_AVANZAMENTO, '<button class="btn" id="av-modello-btn" aria-expanded="false">Modello fasi</button>')}
        <div class="Box hidden" id="av-modello"></div>
        <div class="Av-kpi" id="av-kpi"></div>
        <div class="row" style="margin:16px 0 12px">
          <div class="BtnGroup" role="group" aria-label="Quali commesse">
            <button class="btn btn-sm" data-filtro="attive">Attive</button>
            <button class="btn btn-sm" data-filtro="tutte">Tutte</button>
          </div>
          <span class="spacer"></span>
          <span class="text-small text-muted">Ore dal Timesheet · avanzamento dalle fasi</span>
        </div>
        <div class="Box Av-tab" id="av-tab"></div>
        <div id="av-senza"></div>
      </div>`));
    const $ = (s) => root.querySelector(s);

    const visibili = () => commesse.filter((c) => filtro === "tutte" || (c.stato || "attiva") === "attiva");
    const sit = (c) => situazione(c, ore.get(c.nome.trim().toLowerCase()) || 0, oggi);
    const ORDINE = { critico: 0, attenzione: 1, ok: 2 };

    function disegna() {
      root.querySelectorAll("[data-filtro]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filtro === filtro)));
      const conFasi = visibili().filter((c) => c.fasi?.length).map((c) => ({ c, s: sit(c) }))
        .sort((a, b) => (a.s.finita - b.s.finita) || (ORDINE[a.s.livello] - ORDINE[b.s.livello]) || ((a.s.prossima?.scadenza || "9") .localeCompare(b.s.prossima?.scadenza || "9")));
      const senza = visibili().filter((c) => !c.fasi?.length);

      // Numeri in alto
      const ritardo = conFasi.filter(({ s }) => s.inRitardo.length).length;
      const sopra = conFasi.filter(({ s }) => s.orePreviste && s.oreUsate > s.orePreviste).length;
      const prossima = conFasi.map(({ c, s }) => s.prossima && { c, f: s.prossima }).filter(Boolean)
        .filter(({ f }) => f.scadenza >= oggi).sort((a, b) => a.f.scadenza.localeCompare(b.f.scadenza))[0];
      const media = conFasi.length ? Math.round(conFasi.reduce((t, { s }) => t + s.perc, 0) / conFasi.length) : 0;
      $("#av-kpi").innerHTML = `
        <div class="Box dash-card"><div class="dash-card-label">Commesse seguite</div><div class="dash-card-val">${conFasi.length}</div><div class="dash-card-sub">avanzamento medio ${media}%</div></div>
        <div class="Box dash-card ${ritardo ? "is-neg" : "is-pos"}"><div class="dash-card-label">In ritardo</div><div class="dash-card-val">${ritardo}</div><div class="dash-card-sub">${ritardo ? "fasi oltre la data prevista" : "tutte nei tempi"}</div></div>
        <div class="Box dash-card ${sopra ? "is-neg" : "is-pos"}"><div class="dash-card-label">Ore superate</div><div class="dash-card-val">${sopra}</div><div class="dash-card-sub">${sopra ? "oltre le ore previste" : "tutte nel budget"}</div></div>
        <div class="Box dash-card ${prossima && quando(prossima.f.scadenza, oggi).match(/oggi|domani|tra [1-7] /) ? "is-warn" : ""}"><div class="dash-card-label">Prossima scadenza</div>
          <div class="dash-card-val">${prossima ? esc(fmtGiorno(prossima.f.scadenza)) : "—"}</div>
          <div class="dash-card-sub">${prossima ? `${esc(prossima.f.nome)} · ${esc(prossima.c.nome)}` : "nessuna data prevista"}</div></div>`;

      $("#av-tab").innerHTML = conFasi.length ? `
        <div class="Av-riga Av-testa" aria-hidden="true"><span>Commessa</span><span>Avanzamento</span><span>Prossima scadenza</span><span>Ore</span></div>
        ${conFasi.map(({ c, s }) => `
          <a class="Av-riga is-${s.finita ? "finita" : s.livello}" href="#/commesse?c=${encodeURIComponent(c.id)}&fasi=1">
            <span class="Av-comm">
              <span class="Av-nome">${esc(c.nome)}${c.cliente ? ` <span class="cm-cliente">${esc(c.cliente)}</span>` : ""}</span>
              <span class="Av-sotto">${s.finita ? "Tutte le fasi fatte" : s.attuale ? `Fase: <strong>${esc(s.attuale.nome)}</strong>` : ""}${s.motivi.length && !s.finita ? ` <span class="Av-motivo">· ${esc(s.motivi.join(" · "))}</span>` : ""}</span>
            </span>
            <span class="Av-avanz">${htmlBarra(s.perc, s.finita ? "finita" : s.livello)}<strong>${s.perc}%</strong><span class="Av-fasi text-muted">${s.fasi.filter((f) => f.stato === "fatta").length}/${s.fasi.length} fasi</span></span>
            <span class="Av-scad">${s.prossima ? `<span>${esc(s.prossima.nome)}</span><span class="Av-quando ${s.prossima.scadenza < oggi ? "is-critico" : ""}">${esc(fmtGiorno(s.prossima.scadenza))} · ${esc(quando(s.prossima.scadenza, oggi))}</span>` : '<span class="text-muted">—</span>'}</span>
            <span class="Av-ore-cel">${htmlOre(s)}${s.orePreviste ? htmlBarra(Math.round(s.usoOre * 100), s.oreUsate > s.orePreviste ? "critico" : s.usoOre >= 0.9 ? "attenzione" : "ore") : ""}</span>
          </a>`).join("")}`
        : `<div class="blankslate"><span class="text-muted">${ICONA_AVANZAMENTO}</span><h3>Nessuna commessa con le fasi</h3>
            <p>Imposta le fasi di una commessa qui sotto: si parte dal modello e poi si adattano.</p></div>`;

      $("#av-senza").innerHTML = senza.length ? `
        <h3 class="side-h" style="margin-top:24px">Senza fasi <span class="Counter">${senza.length}</span></h3>
        <div class="Box">${senza.map((c) => `
          <div class="Box-row Av-senza" data-id="${esc(c.id)}">
            <a href="#/commesse?c=${encodeURIComponent(c.id)}" class="Av-nome">${esc(c.nome)}${c.cliente ? ` <span class="cm-cliente">${esc(c.cliente)}</span>` : ""}</a>
            <span class="text-small text-muted">${fmtOreBreve(ore.get(c.nome.trim().toLowerCase()) || 0)}h registrate</span>
            <span class="spacer"></span>
            <button class="btn btn-sm av-usa">Usa il modello</button>
          </div>`).join("")}</div>` : "";
    }

    root.addEventListener("click", async (e) => {
      const f = e.target.closest("[data-filtro]");
      if (f) { filtro = f.dataset.filtro; history.replaceState(history.state, "", `#/progetti${filtro === "attive" ? "" : "?filtro=tutte"}`); return disegna(); }
      const usa = e.target.closest(".av-usa");
      if (usa) {
        const c = commesse.find((x) => x.id === usa.closest("[data-id]").dataset.id);
        const fasi = nuoveFasiDaModello(modello);
        try { await store.update(COLL_COMMESSE, c.id, { fasi }); c.fasi = fasi; disegna(); flash(`Fasi del modello aggiunte a ${c.nome}: aggiungi le date nella scheda.`, "success", 4000); }
        catch (err) { flash("Errore: " + (err.code || err.message), "error"); }
      }
    });

    /* ---------- Modello fasi ---------- */
    const box = $("#av-modello");
    $("#av-modello-btn").addEventListener("click", (e) => {
      const aperto = box.classList.toggle("hidden") === false;
      e.currentTarget.setAttribute("aria-expanded", String(aperto));
      if (aperto) disegnaModello();
    });
    function disegnaModello() {
      const riga = (f = {}) => `<div class="Mod-riga"><input class="form-control form-control-sm" name="nome" value="${esc(f.nome)}" placeholder="Nome fase" aria-label="Nome fase">
        <input class="form-control form-control-sm" name="ore" inputmode="decimal" value="${f.ore ?? ""}" placeholder="Ore" aria-label="Ore previste">
        <button type="button" class="btn btn-sm btn-invisible btn-icon mod-togli" title="Togli" aria-label="Togli">${icTrash}</button></div>`;
      box.innerHTML = `
        <div class="Box-header"><span class="Box-title">Modello fasi</span><span class="text-small text-muted">Le fasi e le ore proposte per ogni commessa nuova</span></div>
        <form class="Box-body" id="mod-form">
          <div class="Mod-lista">${modello.map(riga).join("")}</div>
          <div class="row" style="margin-top:12px"><button type="button" class="btn btn-sm" id="mod-agg">+ Aggiungi fase</button><span class="spacer"></span>
            <button type="button" class="btn btn-sm" id="mod-chiudi">Chiudi</button><button class="btn btn-sm btn-primary" type="submit">Salva modello</button></div>
        </form>`;
      box.querySelector("#mod-agg").addEventListener("click", () => box.querySelector(".Mod-lista").insertAdjacentHTML("beforeend", riga()));
      box.querySelector(".Mod-lista").addEventListener("click", (e) => { if (e.target.closest(".mod-togli")) e.target.closest(".Mod-riga").remove(); });
      box.querySelector("#mod-chiudi").addEventListener("click", () => $("#av-modello-btn").click());
      box.querySelector("#mod-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fasi = [...box.querySelectorAll(".Mod-riga")].map((r) => ({ nome: r.querySelector("[name=nome]").value.trim(), ore: Number(r.querySelector("[name=ore]").value.replace(",", ".")) || 0 })).filter((f) => f.nome);
        if (!fasi.length) return flash("Il modello deve avere almeno una fase.", "warn");
        try { await salvaModello(store, fasi); modello.splice(0, modello.length, ...fasi); flash("Modello salvato: vale per le prossime commesse.", "success"); $("#av-modello-btn").click(); }
        catch (err) { flash("Errore: " + (err.code || err.message), "error"); }
      });
    }

    disegna();
  },
};
