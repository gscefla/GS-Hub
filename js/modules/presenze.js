// Modulo Timesheet (presenze): ore lavorate giorno per giorno.
// Dati: users/{uid}/presenze/{YYYY-MM-DD} = { data, ore, tipo, commessa, note, aggiornato }
// Elenco commesse usate: users/{uid}/commesse/{chiave} = { nome, ultimoUso }

import { h, esc, flash, icons, titoloPagina, annullabile } from "../core/ui.js";
import { oreStandard } from "../core/profilo.js";
import { COLL_COMMESSE, chiaveCommessa } from "../core/commesse.js";
import { parametri } from "../core/navigazione.js";
import { apriUte, ICONA_UTE } from "../core/ute-dialogo.js";

const COLLEZIONE = "presenze";
// Su schermi stretti la mappa usa sempre la vista mensile
const TELEFONO = matchMedia("(max-width: 700px)");
let ORE_STANDARD = 8; // ore previste per un giorno feriale (dal Profilo)

export const TIPI = {
  lavoro:   { label: "Ufficio",       cls: "Label--success" },
  smart:    { label: "Smart working", cls: "Label--accent" },
  trasferta:{ label: "Trasferta",     cls: "Label--accent" },
  permesso: { label: "Permesso",      cls: "Label--attention" },
  ferie:    { label: "Ferie",         cls: "Label--done" },
  malattia: { label: "Malattia",      cls: "Label--danger" },
  festivo:  { label: "Festivo",       cls: "Label--secondary" },
};
export const TIPI_LAVORATIVI = ["lavoro", "smart", "trasferta", "permesso"];
export const TIPI_ASSENZA = ["ferie", "malattia", "festivo"];

const ICONA_COPIA = '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>';
const ICONA_FULMINE = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M9.504.43a1.516 1.516 0 0 1 2.437 1.713L10.415 5.5h2.123c1.57 0 2.346 1.909 1.22 3.004l-7.34 7.142a1.249 1.249 0 0 1-.871.354h-.302a1.25 1.25 0 0 1-1.157-1.723L5.633 10.5H3.462c-1.57 0-2.346-1.909-1.22-3.004L9.503.429Zm1.047 1.074L3.286 8.571A.25.25 0 0 0 3.462 9H6.75a.75.75 0 0 1 .694 1.034l-1.713 4.188 6.982-6.793A.25.25 0 0 0 12.538 7H9.25a.75.75 0 0 1-.683-1.06l2.008-4.418.003-.006a.036.036 0 0 0-.004-.009l-.006-.006-.008-.003h-.006l-.004.006Z"/></svg>';
const MESI = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const GIORNI = ["dom","lun","mar","mer","gio","ven","sab"];

/* ---------- Date ---------- */
const pad = (n) => String(n).padStart(2, "0");
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const oggiIso = () => iso(new Date());
const giorniNelMese = (y, m) => new Date(y, m + 1, 0).getDate();

function pasqua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const hh = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451);
  const mese = Math.floor((hh + l - 7 * m + 114) / 31), giorno = ((hh + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mese - 1, giorno);
}

const festivitaCache = {};
export function festivita(y) {
  if (festivitaCache[y]) return festivitaCache[y];
  const f = {
    [`${y}-01-01`]: "Capodanno", [`${y}-01-06`]: "Epifania", [`${y}-04-25`]: "Liberazione",
    [`${y}-05-01`]: "Festa del lavoro", [`${y}-06-02`]: "Festa della Repubblica",
    [`${y}-08-15`]: "Ferragosto", [`${y}-11-01`]: "Ognissanti", [`${y}-12-08`]: "Immacolata",
    [`${y}-12-25`]: "Natale", [`${y}-12-26`]: "Santo Stefano",
  };
  const p = pasqua(y);
  f[iso(p)] = "Pasqua";
  const lun = new Date(p); lun.setDate(p.getDate() + 1);
  f[iso(lun)] = "Lunedì dell'Angelo";
  return (festivitaCache[y] = f);
}

// Numero settimana ISO 8601 (settimana che inizia di lunedì)
export function settimanaIso(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const inizioAnno = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - inizioAnno) / 864e5 + 1) / 7);
}

export const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;

/* ---------- Ore ---------- */
// Accetta "7", "7,5", "7.5", "7:30"
export function parseOre(s) {
  s = String(s || "").trim();
  if (!s) return null;
  const hm = s.match(/^(\d{1,2}):(\d{1,2})$/);
  const n = hm ? Number(hm[1]) + Number(hm[2]) / 60 : Number(s.replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 24) return NaN;
  return Math.round(n * 100) / 100;
}
export const fmtOre = (n) => (n == null || n === "" ? "" : Number(n).toLocaleString("it-IT", { maximumFractionDigits: 2 }));
export const fmtSaldo = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmtOre(Math.abs(n));

/* ---------- Calcoli ---------- */
function statistiche(records, daIso, aIso, limiteOggi = true) {
  const oggi = oggiIso();
  // Le ore previste si contano solo dal primo giorno compilato (inizio uso dell'app).
  // Nessun dato = nessuna ora prevista, quindi saldo 0.
  const compilati = Object.keys(records).filter((k) => !recordVuoto(records[k])).sort();
  const inizio = compilati[0];
  let ore = 0, giorni = 0, ferie = 0, malattia = 0, previste = 0;
  const d = new Date(daIso + "T00:00:00"), fine = new Date(aIso + "T00:00:00");
  for (; d <= fine; d.setDate(d.getDate() + 1)) {
    const k = iso(d);
    const r = records[k];
    if (r) {
      ore += Number(r.ore) || 0;
      if ((Number(r.ore) || 0) > 0 && (!r.tipo || TIPI_LAVORATIVI.includes(r.tipo))) giorni++;
      if (r.tipo === "ferie") ferie++;
      if (r.tipo === "malattia") malattia++;
    }
    const feriale = !isWeekend(d) && !festivita(d.getFullYear())[k] && !(r && TIPI_ASSENZA.includes(r.tipo));
    // Oggi conta solo se già compilato; i giorni futuri non contano.
    const passato = !limiteOggi || k < oggi || (k === oggi && r && !recordVuoto(r));
    if (feriale && inizio && k >= inizio && passato) previste += ORE_STANDARD;
  }
  return { ore, giorni, ferie, malattia, previste, saldo: ore - previste, media: giorni ? ore / giorni : 0 };
}

export function recordVuoto(r) {
  return !r || (!(Number(r.ore) > 0) && !r.tipo && !r.note && !r.commessa);
}

function livello(r) {
  const o = Number(r?.ore) || 0;
  if (!o) return 0;
  if (o < 4) return 1;
  if (o < ORE_STANDARD) return 2;
  if (o <= ORE_STANDARD) return 3;
  return 4;
}

/* ---------- Modulo ---------- */
export default {
  id: "presenze",
  title: "Timesheet",
  icon: icons.calendar,

  async render(root, { store, user, profilo, params }) {
    ORE_STANDARD = oreStandard(profilo);
    const now = new Date();
    const state = { anno: now.getFullYear(), mese: now.getMonth(), records: {}, annoCaricato: null, vista: localStorage.getItem("presenze:vista") || "anno" };

    root.appendChild(h(titoloPagina("Timesheet", icons.calendar)));
    root.appendChild(h(`
      <div class="layout presenze-layout">
        <datalist id="elenco-commesse"></datalist>
        <aside class="stack" id="side"></aside>
        <section class="stack">
          <div class="Box p-mappa">
            <div class="Box-header">
              <span class="Box-title" id="hm-title"></span>
              <span class="spacer"></span>
              <div class="SegmentedControl" role="group" aria-label="Vista">
                <button class="SegmentedControl-item" data-vista="anno">Anno</button>
                <button class="SegmentedControl-item" data-vista="mese">Mese</button>
              </div>
              <div class="BtnGroup">
                <button class="btn btn-sm btn-icon" data-hm="-1" aria-label="Precedente">${icons.chevronLeft}</button>
                <button class="btn btn-sm btn-icon" data-hm="1" aria-label="Successivo">${icons.chevronRight}</button>
              </div>
            </div>
            <div class="Box-body">
              <div class="heatmap-wrap" id="heatmap"></div>
            </div>
          </div>

          <div class="Box p-mese">
            <div class="Box-header">
              <div class="BtnGroup">
                <button class="btn btn-sm btn-icon" data-mese="-1" aria-label="Mese precedente">${icons.chevronLeft}</button>
                <button class="btn btn-sm btn-icon" data-mese="1" aria-label="Mese successivo">${icons.chevronRight}</button>
              </div>
              <span class="Box-title" id="mese-title" style="text-transform:capitalize"></span>
              <button class="btn btn-sm btn-invisible" id="vai-oggi">Oggi</button>
              <span class="spacer"></span>
              <span class="text-small text-muted" id="stato-salvataggio"></span>
              <div class="esporta">
                <button class="btn btn-sm" id="export" title="Esporta il mese in CSV">${icons.download}<span>CSV</span></button>
                <button class="btn btn-sm" id="ute" title="Report UTE in Excel (.xls) per un periodo a scelta">${ICONA_UTE}<span>UTE</span></button>
              </div>
            </div>
            <div class="stats" id="stats-mese"></div>
            <div class="rapida" id="rapida" hidden></div>
            <table class="table tabella-presenze" id="tabella-presenze">
              <thead><tr><th colspan="2">Giorno</th><th>Ore</th><th>Tipo</th><th class="col-commessa">Commessa</th><th class="col-note">Note</th></tr></thead>
              <tbody id="righe"></tbody>
            </table>
            <div class="solo-mobile Box-footer" style="text-align:center">
              <button class="btn btn-sm btn-invisible" id="mostra-festivi" type="button">Mostra sabati, domeniche e festivi</button>
            </div>
          </div>
        </section>
      </div>`));

    const $ = (s) => root.querySelector(s);
    const statoEl = $("#stato-salvataggio");

    // Commesse: elenco salvato + quelle trovate nelle registrazioni caricate
    const commesse = new Map();
    function aggiungiCommessaLocale(nome) {
      const k = nome.trim().toLowerCase();
      if (k && !commesse.has(k)) commesse.set(k, nome.trim());
    }
    function aggiornaDatalist() {
      for (const r of Object.values(state.records)) if (r.commessa) aggiungiCommessaLocale(r.commessa);
      const nomi = [...commesse.values()].sort((a, b) => a.localeCompare(b, "it"));
      $("#elenco-commesse").innerHTML = nomi.map((n) => `<option value="${esc(n)}"></option>`).join("");
    }
    async function registraCommessa(nome) {
      const k = nome.trim().toLowerCase();
      const nuova = !commesse.has(k);
      aggiungiCommessaLocale(nome);
      try { await store.update(COLL_COMMESSE, chiaveCommessa(nome), { nome: nome.trim() }); } catch (e) { console.warn(e); }
      if (nuova) aggiornaDatalist();
    }
    try { (await store.list(COLL_COMMESSE)).forEach((c) => c.nome && aggiungiCommessaLocale(c.nome)); }
    catch (e) { console.warn("Commesse non caricate", e); }

    async function caricaAnno(anno) {
      if (state.annoCaricato === anno) return;
      const lista = await store.listRange(COLLEZIONE, "data", `${anno}-01-01`, `${anno}-12-31`);
      state.records = Object.fromEntries(lista.map((r) => [r.data, r]));
      state.annoCaricato = anno;
      aggiornaDatalist();
    }

    /* --- Sidebar --- */
    function renderSide() {
      const s = statistiche(state.records, `${state.anno}-01-01`, `${state.anno}-12-31`);
      const oggi = oggiIso();
      const rOggi = state.records[oggi] || {};
      $("#side").innerHTML = `
        <div class="Box p-oggi">
          <div class="Box-header"><span class="Box-title">${icons.clock} Oggi</span>
            <span class="text-muted text-small">${new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</span></div>
          <form class="Box-body" id="form-oggi">
            <div class="form-group">
              <label for="ore-oggi">Ore lavorate</label>
              <input class="form-control" id="ore-oggi" inputmode="decimal" placeholder="es. 8 oppure 7:30" value="${esc(fmtOre(rOggi.ore))}">
            </div>
            <div class="form-group">
              <label for="tipo-oggi">Tipo</label>
              <select class="form-control" id="tipo-oggi">${opzioniTipo(rOggi.tipo || "lavoro")}</select>
            </div>
            <div class="form-group">
              <label for="commessa-oggi">Commessa</label>
              <input class="form-control" id="commessa-oggi" data-commessa="elenco-commesse" autocomplete="off" placeholder="Codice" value="${esc(rOggi.commessa)}">
            </div>
            <button class="btn btn-primary" type="submit" style="width:100%">Salva</button>
          </form>
        </div>
        <div class="p-riepilogo">
          <h3 style="font-size:16px;margin-bottom:8px">Riepilogo ${state.anno}</h3>
          <ul class="side-list">
            <li><span class="text-muted">Ore lavorate</span><strong>${fmtOre(s.ore)}</strong></li>
            <li><span class="text-muted">Giorni lavorati</span><strong>${s.giorni}</strong></li>
            <li><span class="text-muted">Media ore/giorno</span><strong>${fmtOre(s.media.toFixed(2))}</strong></li>
            <li><span class="text-muted">Saldo ore</span><strong>${fmtSaldo(s.saldo)}</strong></li>
            <li><span class="text-muted">Giorni di ferie</span><strong>${s.ferie}</strong></li>
            <li><span class="text-muted">Giorni di malattia</span><strong>${s.malattia}</strong></li>
          </ul>
        </div>`;
      $("#form-oggi").addEventListener("submit", async (e) => {
        e.preventDefault();
        const ore = parseOre($("#ore-oggi").value);
        if (Number.isNaN(ore)) return flash("Ore non valide: usa un numero tra 0 e 24 (es. 7,5 o 7:30).", "error");
        const prec = state.records[oggi] || {};
        await salva(oggi, { ore, tipo: $("#tipo-oggi").value, commessa: $("#commessa-oggi").value.trim(), note: prec.note || "" });
        renderAll();
        if (!recordVuoto(prec) && state.records[oggi]) annullabile(`Oggi aggiornato: ${fmtOre(prec.ore) || 0}h → ${fmtOre(state.records[oggi].ore) || 0}h`, () => ripristina(oggi, prec));
        else if (state.records[oggi]) flash("Presenza di oggi salvata.", "success");
      });
    }

    function opzioniTipo(sel) {
      return `<option value="">—</option>` + Object.entries(TIPI)
        .map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${v.label}</option>`).join("");
    }

    /* --- Heatmap stile GitHub --- */
    function cella(d, fest, extra = "") {
      const k = iso(d), r = state.records[k];
      const tipo = r?.tipo;
      const cls = tipo === "ferie" ? "ferie" : tipo === "malattia" ? "malattia" : "";
      const testo = `W${settimanaIso(d)} · ${d.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" })}: ` +
        (r && !recordVuoto(r) ? `${fmtOre(r.ore) || 0} ore${tipo ? " · " + TIPI[tipo]?.label : ""}` : fest[k] || "nessun dato");
      return `<div class="hm-cell ${cls}" data-l="${livello(r)}" data-giorno="${k}" title="${esc(testo)}">${extra}</div>`;
    }

    function legenda() {
      return `<div class="heatmap-legend">Meno
          <span class="sq" style="background:var(--heat-0)"></span><span class="sq" style="background:var(--heat-1)"></span>
          <span class="sq" style="background:var(--heat-2)"></span><span class="sq" style="background:var(--heat-3)"></span>
          <span class="sq" style="background:var(--heat-4)"></span> Più
          &nbsp;·&nbsp;<span class="sq" style="background:var(--done-fg);opacity:.6"></span> Ferie
          <span class="sq" style="background:var(--danger-fg);opacity:.5"></span> Malattia
        </div>`;
    }

    function renderHeatmap() {
      root.querySelectorAll("[data-vista]").forEach((b) => b.setAttribute("aria-current", b.dataset.vista === state.vista ? "true" : "false"));
      if (state.vista === "mese" || TELEFONO.matches) return renderHeatmapMese();
      const anno = state.anno;
      const fest = festivita(anno);
      const s = statistiche(state.records, `${anno}-01-01`, `${anno}-12-31`);
      $("#hm-title").textContent = `${fmtOre(s.ore)} ore lavorate nel ${anno}`;
      const inizio = new Date(anno, 0, 1);
      const offset = (inizio.getDay() + 6) % 7; // lunedì = 0
      const primo = new Date(anno, 0, 1 - offset);
      const settimane = Math.ceil((offset + Math.round((new Date(anno, 11, 31) - inizio) / 864e5) + 1) / 7);

      // Griglia unica riga per riga: mesi, 7 giorni (lun→dom), numeri settimana
      const giornoDi = (w, g) => new Date(anno, 0, 1 - offset + w * 7 + g);
      let html = '<span class="hm-lbl"></span>';
      for (let w = 0; w < settimane; w++) {
        let label = "";
        for (let g = 0; g < 7; g++) {
          const d = giornoDi(w, g);
          if (d.getFullYear() === anno && d.getDate() === 1) label = MESI[d.getMonth()].slice(0, 3);
        }
        html += `<span class="hm-mese">${label}</span>`;
      }
      const etichette = ["lun", "", "mer", "", "ven", "", ""];
      for (let g = 0; g < 7; g++) {
        html += `<span class="hm-lbl">${etichette[g]}</span>`;
        for (let w = 0; w < settimane; w++) {
          const d = giornoDi(w, g);
          html += d.getFullYear() !== anno ? '<div class="hm-cell empty"></div>' : cella(d, fest);
        }
      }
      html += '<span class="hm-lbl"></span>';
      for (let w = 0; w < settimane; w++) html += `<span class="hm-sett">W${pad(settimanaIso(giornoDi(w, 0)))}</span>`;
      void primo;
      $("#heatmap").innerHTML = `<div class="hm-year" style="--weeks:${settimane}">${html}</div>${legenda()}`;
    }

    function renderHeatmapMese() {
      const { anno, mese } = state;
      const fest = festivita(anno);
      const n = giorniNelMese(anno, mese);
      const s = statistiche(state.records, `${anno}-${pad(mese + 1)}-01`, `${anno}-${pad(mese + 1)}-${pad(n)}`);
      $("#hm-title").textContent = `${fmtOre(s.ore)} ore lavorate a ${MESI[mese]} ${anno}`;
      const offset = (new Date(anno, mese, 1).getDay() + 6) % 7;
      let celle = ["", "lun", "mar", "mer", "gio", "ven", "sab", "dom"].map((g) => `<span class="hm-dow">${g}</span>`).join("");
      const oggi = oggiIso();
      const settimane = Math.ceil((offset + n) / 7);
      for (let w = 0; w < settimane; w++) {
        const lun = new Date(anno, mese, 1 - offset + w * 7);
        celle += `<span class="hm-wk">W${pad(settimanaIso(lun))}</span>`;
        for (let g = 0; g < 7; g++) {
          const d = new Date(anno, mese, 1 - offset + w * 7 + g);
          if (d.getMonth() !== mese) { celle += '<div class="hm-cell empty"></div>'; continue; }
          const r = state.records[iso(d)];
          const ore = r && Number(r.ore) > 0 ? `<small>${fmtOre(r.ore)}h</small>` : "";
          celle += cella(d, fest, `<span class="hm-num ${iso(d) === oggi ? "is-today" : ""}">${d.getDate()}</span>${ore}`);
        }
      }
      $("#heatmap").innerHTML = `<div class="hm-month-grid">${celle}</div>${legenda()}`;
    }

    /* --- Tabella del mese --- */
    function renderMese() {
      const { anno, mese } = state;
      $("#mese-title").textContent = `${MESI[mese]} ${anno}`;
      const n = giorniNelMese(anno, mese);
      const fest = festivita(anno);
      const oggi = oggiIso();
      renderStatsMese();

      let html = "";
      for (let g = 1; g <= n; g++) {
        const d = new Date(anno, mese, g);
        const k = iso(d), r = state.records[k] || {};
        const we = isWeekend(d), fe = fest[k];
        const vuotoFestivo = (we || fe) && recordVuoto(state.records[k]);
        html += `<tr data-giorno="${k}" class="${we || fe ? "is-weekend" : ""} ${vuotoFestivo ? "is-festivo-vuoto" : ""} ${k === oggi ? "is-today" : ""}">
          <td class="day-num">${g}</td>
          <td class="col-giorno">${GIORNI[d.getDay()]}${fe ? ` <span class="Label Label--secondary" title="${esc(fe)}">festa</span>` : ""}${bottoneCopia(k, d, fe)}</td>
          <td class="col-ore"><input class="form-control form-control-sm" name="ore" inputmode="decimal" value="${esc(fmtOre(r.ore))}" aria-label="Ore del ${g}"></td>
          <td class="col-tipo"><select class="form-control form-control-sm" name="tipo" aria-label="Tipo del ${g}">${opzioniTipo(r.tipo || "")}</select></td>
          <td class="col-commessa"><input class="form-control form-control-sm" name="commessa" data-commessa="elenco-commesse" autocomplete="off" value="${esc(r.commessa)}" placeholder="Commessa" aria-label="Commessa del ${g}"></td>
          <td class="col-note"><input class="form-control form-control-sm" name="note" value="${esc(r.note)}" placeholder="Note" aria-label="Note del ${g}"></td>
        </tr>`;
      }
      $("#righe").innerHTML = html;
      renderRapida();
    }

    /* --- Compilazione rapida --- */
    // Si copiano solo i giorni di lavoro (Ufficio, Smart, Trasferta) con ore: ore, tipo e commessa, non le note.
    const copiabile = (r) => r && Number(r.ore) > 0 && ["lavoro", "smart", "trasferta"].includes(r.tipo);
    const libero = (k, d) => !isWeekend(d) && !festivita(d.getFullYear())[k] && recordVuoto(state.records[k]);
    const descr = (r) => `${fmtOre(r.ore)}h ${TIPI[r.tipo].label}${r.commessa ? " · " + r.commessa : ""}`;
    function giornoPrima(k) {
      return Object.keys(state.records).filter((x) => x < k && copiabile(state.records[x])).sort().pop();
    }
    function bottoneCopia(k, d) {
      if (k > oggiIso() || !libero(k, d)) return "";
      const da = giornoPrima(k);
      if (!da) return "";
      return `<button type="button" class="btn-copia" data-copia-da="${da}" title="Come ${esc(dataCorta(da))}: ${esc(descr(state.records[da]))}" aria-label="Copia ${esc(dataCorta(da))}">${ICONA_COPIA}<span><span class="btn-copia-come">Come </span>${esc(dataCorta(da).split(" ").slice(0, 2).join(" "))}</span></button>`;
    }
    // Settimana corrente (fino a oggi) dalla settimana scorsa, solo nei giorni feriali vuoti
    function pianoSettimana() {
      const t = new Date(); t.setHours(12, 0, 0, 0);
      const lun = new Date(t); lun.setDate(t.getDate() - ((t.getDay() + 6) % 7));
      const piano = [];
      for (let i = 0; i < 5; i++) {
        const d = new Date(lun); d.setDate(lun.getDate() + i);
        const k = iso(d);
        if (k > oggiIso() || !libero(k, d)) continue;
        const s = new Date(d); s.setDate(d.getDate() - 7);
        const r = state.records[iso(s)];
        if (copiabile(r)) piano.push({ k, da: iso(s), r });
      }
      return { piano, sett: settimanaIso(new Date(lun.getTime() - 7 * 864e5)) };
    }
    function renderRapida() {
      const el = $("#rapida");
      const { piano, sett } = pianoSettimana();
      const oggi = oggiIso(), d = new Date();
      const daOggi = libero(oggi, d) ? giornoPrima(oggi) : null;
      // Solo nel mese che contiene oggi, e solo se c'è qualcosa da fare
      const meseOggi = d.getFullYear() === state.anno && d.getMonth() === state.mese;
      if (!meseOggi || (!piano.length && !daOggi)) { el.hidden = true; el.innerHTML = ""; return; }
      el.hidden = false;
      const giorni = piano.map((p) => GIORNI[new Date(p.k + "T12:00").getDay()]).join(", ");
      el.innerHTML = `
        <span class="rapida-titolo">${ICONA_FULMINE} Compilazione rapida</span>
        ${piano.length ? `<button type="button" class="btn btn-sm" id="copia-settimana" title="${esc(piano.map((p) => `${dataCorta(p.k)} ← ${descr(p.r)}`).join("\n"))}">${ICONA_COPIA}<span>Copia la settimana scorsa <span class="text-muted">(W${pad(sett)})</span></span></button>
          <span class="rapida-nota">riempie ${piano.length === 1 ? "1 giorno vuoto" : piano.length + " giorni vuoti"}: ${giorni}</span>` : ""}
        ${daOggi && !(piano.length && piano.some((p) => p.k === oggi)) ? `<button type="button" class="btn btn-sm" id="copia-oggi" data-copia-da="${daOggi}">${ICONA_COPIA}<span>Oggi come ${esc(dataCorta(daOggi))}</span></button>
          <span class="rapida-nota">${esc(descr(state.records[daOggi]))}</span>` : ""}`;
    }
    // Scrive i giorni del piano e propone Annulla per tutti insieme
    async function copiaGiorni(piano, msg) {
      const fatti = [];
      try {
        for (const { k, r } of piano) { // in sequenza: stessa collezione (vedi offline.js)
          await salva(k, { ore: r.ore, tipo: r.tipo, commessa: r.commessa, note: "" });
          fatti.push(k);
        }
      } catch { /* già segnalato */ }
      renderAll();
      if (!fatti.length) return;
      evidenzia(fatti);
      annullabile(msg, async () => {
        for (const k of fatti) { await store.remove(COLLEZIONE, k); delete state.records[k]; }
        renderAll();
      }, { ms: 8000 });
    }
    function evidenzia(giorni) {
      for (const k of giorni) {
        const tr = root.querySelector(`tr[data-giorno="${k}"]`);
        tr?.classList.add("is-copiata"); setTimeout(() => tr?.classList.remove("is-copiata"), 2500);
      }
    }
    root.addEventListener("click", (e) => {
      const b = e.target.closest("#copia-settimana, #copia-oggi, .btn-copia");
      if (!b) return;
      if (b.id === "copia-settimana") {
        const { piano, sett } = pianoSettimana();
        return copiaGiorni(piano, `Copiati ${piano.length === 1 ? "1 giorno" : piano.length + " giorni"} dalla W${pad(sett)}`);
      }
      const k = b.id === "copia-oggi" ? oggiIso() : b.closest("tr").dataset.giorno;
      const r = state.records[b.dataset.copiaDa];
      copiaGiorni([{ k, r }], `${dataCorta(k)} come ${dataCorta(b.dataset.copiaDa)}: ${descr(r)}`);
    });

    function renderStatsMese() {
      const { anno, mese } = state;
      const n = giorniNelMese(anno, mese);
      const s = statistiche(state.records, `${anno}-${pad(mese + 1)}-01`, `${anno}-${pad(mese + 1)}-${pad(n)}`);
      $("#stats-mese").innerHTML = `
        <div class="stat"><div class="stat-value">${fmtOre(s.ore)}</div><div class="stat-label">Ore lavorate</div></div>
        <div class="stat"><div class="stat-value">${s.giorni}</div><div class="stat-label">Giorni lavorati</div></div>
        <div class="stat"><div class="stat-value">${fmtOre(s.media.toFixed(2))}</div><div class="stat-label">Media ore/giorno</div></div>
        <div class="stat"><div class="stat-value">${fmtOre(s.previste)}</div><div class="stat-label">Ore previste (${fmtOre(ORE_STANDARD)}h/giorno)</div></div>
        <div class="stat"><div class="stat-value" style="color:${s.saldo < 0 ? "var(--danger-fg)" : "var(--success-fg)"}">${fmtSaldo(s.saldo)}</div><div class="stat-label">Saldo</div></div>`;
    }

    function renderAll() { renderSide(); renderHeatmap(); renderMese(); }

    /* --- Salvataggio --- */
    async function salva(giorno, { ore, tipo, commessa, note }) {
      const vuoto = recordVuoto({ ore, tipo, commessa, note });
      const prima = state.records[giorno];
      statoEl.textContent = "Salvataggio…";
      try {
        if (vuoto) {
          await store.remove(COLLEZIONE, giorno);
          delete state.records[giorno];
          if (prima && !recordVuoto(prima)) annullabile(`Giorno svuotato: ${dataCorta(giorno)}`, () => ripristina(giorno, prima));
        } else {
          const rec = { data: giorno, ore: ore ?? 0, tipo: tipo || "", commessa: commessa || "", note: note || "" };
          await store.set(COLLEZIONE, giorno, rec);
          if (rec.commessa) await registraCommessa(rec.commessa);
          state.records[giorno] = rec;
        }
        statoEl.textContent = "Salvato";
      } catch (e) {
        console.error(e);
        statoEl.textContent = "";
        flash("Errore di salvataggio: " + (e.code || e.message), "error", 6000);
        throw e;
      }
    }

    // Rimette un giorno com'era (tasto Annulla)
    async function ripristina(giorno, rec) {
      const { id: _id, aggiornato: _agg, ...dati } = rec;
      await store.set(COLLEZIONE, giorno, dati);
      state.records[giorno] = rec;
      renderAll();
    }
    const dataCorta = (g) => new Date(g + "T12:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" });

    $("#righe").addEventListener("change", async (e) => {
      const tr = e.target.closest("tr[data-giorno]");
      if (!tr) return;
      const giorno = tr.dataset.giorno;
      const oreInput = tr.querySelector('[name="ore"]');
      const tipoSel = tr.querySelector('[name="tipo"]');
      const ore = parseOre(oreInput.value);
      if (Number.isNaN(ore)) { flash("Ore non valide: usa un numero tra 0 e 24 (es. 7,5 o 7:30).", "error"); oreInput.focus(); return; }
      // Se inserisco ore senza tipo, il tipo predefinito è "Ufficio"
      if (e.target === oreInput && ore > 0 && !tipoSel.value) tipoSel.value = "lavoro";
      try {
        await salva(giorno, { ore, tipo: tipoSel.value, commessa: tr.querySelector('[name="commessa"]').value.trim(), note: tr.querySelector('[name="note"]').value.trim() });
        oreInput.value = fmtOre(state.records[giorno]?.ore || null) || "";
        renderSide(); renderHeatmap(); renderStatsMese();
      } catch { /* già segnalato */ }
    });

    /* --- Navigazione --- */
    async function vaiA(anno, mese, giornoDaEvidenziare) {
      state.anno = anno; state.mese = mese;
      // il mese guardato sta nell'indirizzo (#/presenze?m=AAAA-MM, niente per il mese di oggi), senza passi nella
      // cronologia: Indietro e ricarica tornano lì. ?g= (giorno da evidenziare) si toglie dopo l'uso.
      const t = new Date();
      parametri({ g: null, m: anno === t.getFullYear() && mese === t.getMonth() ? null : `${anno}-${pad(mese + 1)}` });
      await caricaAnno(anno);
      renderAll();
      if (giornoDaEvidenziare) {
        const tr = root.querySelector(`tr[data-giorno="${giornoDaEvidenziare}"]`);
        tr?.scrollIntoView({ block: "center", behavior: "smooth" });
        // Su telefono niente focus: farebbe comparire l'anello blu (e la tastiera) sul campo ore
        if (!TELEFONO.matches) tr?.querySelector('[name="ore"]')?.focus({ preventScroll: true });
        // Fascia sulla riga che poi sfuma (Dashboard, mappa annuale e mensile, "Oggi")
        tr?.classList.add("is-evidenziata"); setTimeout(() => tr?.classList.remove("is-evidenziata"), 2500);
      }
    }

    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b?.dataset.mese) {
        const d = new Date(state.anno, state.mese + Number(b.dataset.mese), 1);
        vaiA(d.getFullYear(), d.getMonth());
      } else if (b?.dataset.hm) {
        if (state.vista === "anno" && !TELEFONO.matches) vaiA(state.anno + Number(b.dataset.hm), state.mese);
        else { const d = new Date(state.anno, state.mese + Number(b.dataset.hm), 1); vaiA(d.getFullYear(), d.getMonth()); }
      } else if (b?.dataset.vista) {
        state.vista = b.dataset.vista;
        localStorage.setItem("presenze:vista", state.vista);
        renderHeatmap();
      } else if (b?.id === "vai-oggi") {
        const t = new Date(); vaiA(t.getFullYear(), t.getMonth(), oggiIso());
      } else if (b?.id === "mostra-festivi") {
        const t = $("#tabella-presenze");
        t.classList.toggle("mostra-festivi");
        b.textContent = t.classList.contains("mostra-festivi") ? "Nascondi sabati, domeniche e festivi vuoti" : "Mostra sabati, domeniche e festivi";
      } else if (b?.id === "export") {
        esportaCsv();
      } else if (b?.id === "ute") {
        apriUte({ store, profilo, anno: state.anno, mese: state.mese, festivita, isWeekend });
      }
      const c = e.target.closest(".hm-cell[data-giorno]");
      if (c) {
        const [y, m] = c.dataset.giorno.split("-").map(Number);
        vaiA(y, m - 1, c.dataset.giorno);
      }
    });

    function esportaCsv() {
      const { anno, mese } = state;
      const n = giorniNelMese(anno, mese);
      const righe = [["Data", "Giorno", "Ore", "Tipo", "Commessa", "Note"]];
      for (let g = 1; g <= n; g++) {
        const d = new Date(anno, mese, g), k = iso(d), r = state.records[k] || {};
        righe.push([k, GIORNI[d.getDay()], fmtOre(r.ore), r.tipo ? TIPI[r.tipo]?.label : "", r.commessa || "", r.note || ""]);
      }
      const csv = "﻿" + righe.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      a.download = `presenze-${anno}-${pad(mese + 1)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    }

    // #/presenze?g=AAAA-MM-GG (dalla Dashboard): apre quel mese e porta al giorno
    const g = params?.get("g");
    if (/^\d{4}-\d{2}-\d{2}$/.test(g || "")) {
      const [y, m] = g.split("-").map(Number);
      await vaiA(y, m - 1, g);
    } else {
      const m = /^(\d{4})-(\d{2})$/.exec(params?.get("m") || "");
      if (m && +m[2] >= 1 && +m[2] <= 12) await vaiA(+m[1], +m[2] - 1);
      else await vaiA(state.anno, state.mese);
    }
    // #/presenze?m=AAAA-MM&ute=1 (dalla chiusura del mese in Dashboard): apre subito la finestra UTE di quel mese
    if (params?.get("ute")) {
      const da = params.get("da"), a = params.get("a");
      parametri({ ute: null, da: null, a: null });
      apriUte({ store, profilo, anno: state.anno, mese: state.mese, festivita, isWeekend, da, a });
    }

    // Passando da telefono a schermo largo (o ruotando) ridisegna la mappa
    const alCambio = () => renderHeatmap();
    TELEFONO.addEventListener("change", alCambio);
    return () => TELEFONO.removeEventListener("change", alCambio);
  },
};
