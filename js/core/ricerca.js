// Ricerca rapida (Ctrl+K / ⌘K, oppure la lente nella barra in alto).
// Un'unica casella per saltare a pagine, commesse, to-do, rimborsi km, richieste e giorni del Timesheet.
// Legge le collezioni solo quando si apre, passando dallo store: le letture uguali ravvicinate
// sono già condivise (core/memoria.js) e senza rete arrivano dalla copia offline (core/offline.js).

import { esc } from "./ui.js";
import { STATI as STATI_COMMESSA } from "./commesse.js";
import { stato as statoPratica } from "./pratiche.js";
import { registraPopup, chiudiPopup, vaiA } from "./navigazione.js";
import { apriRimborso, apriRichiesta } from "./dettaglio-pratiche.js";

const lente = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215ZM11.5 7a4.499 4.499 0 1 0-8.997 0A4.499 4.499 0 0 0 11.5 7Z"/></svg>';
const ICONE = {
  pagina: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z"/></svg>',
  azione: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z"/></svg>',
  giorno: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M4.75 0a.75.75 0 0 1 .75.75V2h5V.75a.75.75 0 0 1 1.5 0V2h1.25c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 13.25 16H2.75A1.75 1.75 0 0 1 1 14.25V3.75C1 2.784 1.784 2 2.75 2H4V.75A.75.75 0 0 1 4.75 0ZM2.5 7.5v6.75c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25V7.5Zm10.75-4H2.75a.25.25 0 0 0-.25.25V6h11V3.75a.25.25 0 0 0-.25-.25Z"/></svg>',
  commessa: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.75 0h2.5C10.216 0 11 .784 11 1.75V3h3.25c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25v-8.5C0 3.784.784 3 1.75 3H5V1.75C5 .784 5.784 0 6.75 0ZM3.5 9.5a3.49 3.49 0 0 1-2-.627v4.377c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V8.873a3.49 3.49 0 0 1-2 .627Zm-1.75-5a.25.25 0 0 0-.25.25V6c0 1.105.895 2 2 2h9c1.105 0 2-.895 2-2V4.75a.25.25 0 0 0-.25-.25H1.75ZM9.5 3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25V3Z"/></svg>',
  todo: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 1.75v11.5c0 .138.112.25.25.25h3.17a.75.75 0 0 1 0 1.5H2.75A1.75 1.75 0 0 1 1 13.25V1.75C1 .784 1.784 0 2.75 0h8.5C12.216 0 13 .784 13 1.75v7.736a.75.75 0 0 1-1.5 0V1.75a.25.25 0 0 0-.25-.25h-8.5a.25.25 0 0 0-.25.25Zm13.274 9.537v-.001l-4.557 4.45a.75.75 0 0 1-1.055-.008l-1.943-1.95a.75.75 0 0 1 1.062-1.058l1.419 1.425 4.026-3.932a.75.75 0 1 1 1.048 1.074ZM4.75 4h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM4 7.75A.75.75 0 0 1 4.75 7h2a.75.75 0 0 1 0 1.5h-2A.75.75 0 0 1 4 7.75Z"/></svg>',
  rimborso: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M3.3 3.6A1.75 1.75 0 0 1 4.9 2.5h6.2c.7 0 1.33.42 1.6 1.07L14 6.6V12a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-.5H5v.5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6.6Zm1.6.4a.25.25 0 0 0-.23.15L3.86 6h8.28l-.81-1.85a.25.25 0 0 0-.23-.15ZM3.5 7.5V10h9V7.5ZM5 8a.75.75 0 1 1 0 1.5A.75.75 0 0 1 5 8Zm6 0a.75.75 0 1 1 0 1.5A.75.75 0 0 1 11 8Z"/></svg>',
  richiesta: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M1.75 1h12.5c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25v-8.5C0 1.784.784 1 1.75 1ZM1.5 2.75v8.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-8.5a.25.25 0 0 0-.25-.25H1.75a.25.25 0 0 0-.25.25Z"/></svg>',
};

const GRUPPI = [
  ["giorno", "Timesheet"], ["pagina", "Pagine"], ["azione", "Azioni"], ["commessa", "Commesse"],
  ["todo", "To-do"], ["rimborso", "Rimborsi km"], ["richiesta", "Richieste"],
];
const MAX_PER_GRUPPO = 5;
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

const soloCifre = (t) => String(t || "").replace(/\D/g, "");
const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const breve = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? `${m[3]}/${m[2]}/${m[1].slice(2)}` : ""; };
const lunga = (d) => `${["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"][d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`;

/** "oggi", "ieri", "domani", "12/11", "12/11/26", "12 novembre", "12 nov 2026" → Date (o null). */
export function leggiData(q, now = new Date()) {
  const t = norm(q).trim();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const rel = { oggi: 0, ieri: -1, domani: 1, "l'altro ieri": -2, altroieri: -2 }[t];
  if (rel != null) return new Date(base.getFullYear(), base.getMonth(), base.getDate() + rel);
  let g, m, a;
  let x = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(t);
  if (x) [g, m, a] = [+x[1], +x[2] - 1, x[3]];
  else if ((x = /^(\d{1,2})\s+([a-z]{3,})(?:\s+(\d{2}|\d{4}))?$/.exec(t))) {
    m = MESI.findIndex((n) => n.startsWith(x[2]));
    if (m < 0) return null;
    [g, a] = [+x[1], x[3]];
  } else return null;
  const anno = a == null ? now.getFullYear() : a.length === 2 ? 2000 + +a : +a;
  const d = new Date(anno, m, g);
  return d.getMonth() === m && d.getDate() === g ? d : null;
}

/** Voci cercabili. Ogni voce: { gruppo, titolo, sotto, badge, href, testo }. */
function vociPagine(moduli) {
  return [
    ...moduli.flatMap((m) => [{ gruppo: "pagina", titolo: m.title, sotto: "", href: `#/${m.id}`, icona: m.icon },
      ...(m.sottopagine || []).map((s) => ({ gruppo: "pagina", titolo: s.titolo, sotto: m.title, href: s.href, icona: s.icona }))]),
    { gruppo: "azione", titolo: "Registra le ore di oggi", sotto: "Timesheet", href: `#/presenze?g=${iso(new Date())}`, parole: "timesheet presenze ore oggi" },
    { gruppo: "azione", titolo: "Nuova commessa", sotto: "Commesse", href: "#/commesse?modo=nuova", parole: "crea aggiungi" },
    { gruppo: "azione", titolo: "Nuovo rimborso km", sotto: "Richieste · Rimborso km", href: "#/richieste/km", parole: "trasferta pdf crea" },
    { gruppo: "azione", titolo: "Nuova richiesta di ferie o permesso", sotto: "Richieste · Ferie e Permessi", href: "#/richieste/ferie", parole: "modifica orario pdf crea" },
    { gruppo: "azione", titolo: "To-do in scadenza", sotto: "To-do", href: "#/todo?filtro=scadenza", parole: "promemoria scadute" },
  ];
}

function vociDati({ commesse, todo, rimborsi, richieste }) {
  const clienti = new Map(commesse.filter((c) => c.nome).map((c) => [norm(c.nome).trim(), c.cliente || ""]));
  const conCliente = (cod) => { const cl = clienti.get(norm(cod).trim()); return cod ? (cl ? `${cod} · ${cl}` : cod) : ""; };
  const v = [];
  for (const c of commesse.filter((c) => c.nome)) {
    const st = STATI_COMMESSA[c.stato || "attiva"] || STATI_COMMESSA.attiva;
    // dettagli della scheda (già letti con la commessa): se il risultato esce per uno di questi, si mostra il motivo
    const persona = (tipo, p) => p && (p.nome || p.email || p.telefono)
      ? { tipo, testo: [p.nome, p.ruolo, p.email, p.telefono].filter(Boolean).join(" · "), extra: soloCifre(p.telefono) } : null;
    const campi = [
      persona("Referente", c.referente),
      ...(c.contatti || []).map((p) => persona("Contatto", p)),
      ...Object.values(c.allegati || {}).filter((a) => a?.nome).map((a) => ({ tipo: a.url && !a.driveId ? "Link" : "Allegato", testo: a.nome, extra: a.url && !a.driveId ? dominio(a.url) : "" })),
      c.note ? { tipo: "Note", testo: c.note.replace(/\s+/g, " ") } : null,
    ].filter(Boolean);
    const sotto = [c.cliente, c.referente?.nome && `Ref. ${c.referente.nome}`].filter(Boolean).join(" · ");
    v.push({ gruppo: "commessa", titolo: c.nome, sotto, cliente: c.cliente || "", base: `${c.nome} ${sotto}`,
      badge: c.stato && c.stato !== "attiva" ? [st.label, st.cls] : null, href: `#/commesse?c=${encodeURIComponent(c.id)}`,
      campi, parole: campi.map((x) => `${x.testo} ${x.extra || ""}`).join(" "), ordine: c.stato === "chiusa" ? 1 : 0 });
  }
  for (const t of todo.filter((t) => t.titolo)) {
    const scad = t.scadenza ? `scade ${breve(t.scadenza)}` : "";
    v.push({ gruppo: "todo", titolo: t.titolo, sotto: [conCliente(t.commessa), scad].filter(Boolean).join(" · "),
      badge: t.fatto ? ["Completata", "Label--secondary"] : null, href: `#/todo?vedi=${encodeURIComponent(t.id)}`,
      parole: conCliente(t.commessa), ordine: t.fatto ? 1 : 0 });
  }
  for (const r of rimborsi) {
    const st = statoPratica("rimborsi", r);
    const km = (Number(r.kmAndata) || 0) + (Number(r.kmRitorno) || 0);
    v.push({ gruppo: "rimborso", titolo: [breve(r.dataIncarico), r.ditta || r.motivo].filter(Boolean).join(" · ") || "Rimborso km",
      sotto: [km ? `${km} km` : "", conCliente(r.commessa)].filter(Boolean).join(" · "), badge: [st.label, `Label--${st.cls}`],
      href: `#/richieste/km?vedi=${encodeURIComponent(r.id)}`, pratica: ["rimborsi", r], parole: ["rimborso trasferta", r.motivo, r.prestazione, r.dataIncarico].join(" "),
      data: r.dataIncarico || "" });
  }
  for (const q of richieste) {
    const st = statoPratica("richieste", q);
    const titolo = q.tipo === "ferie"
      ? `Ferie ${breve(q.ferieDal)}${q.ferieAl && q.ferieAl !== q.ferieDal ? ` → ${breve(q.ferieAl)}` : ""}`
      : `Permesso ${breve(q.giorno)}`;
    v.push({ gruppo: "richiesta", titolo, sotto: q.motivo || "", badge: [st.label, `Label--${st.cls}`],
      href: `#/richieste/ferie?vedi=${encodeURIComponent(q.id)}`, pratica: ["richieste", q], parole: ["richiesta", q.tipo === "ferie" ? "ferie vacanza" : "orario permesso", q.ferieDal, q.giorno].join(" "),
      data: q.ferieDal || q.giorno || "" });
  }
  // più recenti prima per le pratiche
  return v.sort((a, b) => (a.ordine || 0) - (b.ordine || 0) || String(b.data || "").localeCompare(String(a.data || "")));
}

/** Tutte le parole devono comparire; il punteggio premia l'inizio del titolo e l'inizio di parola. */
function punteggio(voce, parole) {
  const titolo = norm(voce.titolo);
  const tutto = voce._testo ??= norm(`${voce.titolo} ${voce.sotto || ""} ${voce.parole || ""}`);
  let p = 0;
  for (const w of parole) {
    if (!tutto.includes(w)) return -1;
    if (titolo.startsWith(w)) p += 3;
    else if (new RegExp(`(^|[\\s·/.-])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(titolo)) p += 2;
    else if (titolo.includes(w)) p += 1;
  }
  return p;
}

/**
 * Se una commessa esce per un dettaglio della scheda (contatto, referente, allegato, note) e non per codice o cliente,
 * sotto al risultato si mostra quel dettaglio: "Biesse · Contatto: Anna Verdi · Acquisti".
 */
function motivo(v, parole) {
  if (!v.campi?.length) return v.sotto;
  const base = norm(v.base);
  const mancanti = parole.filter((w) => !base.includes(w));
  if (!mancanti.length) return v.sotto;
  let meglio = null, n = 0;
  for (const c of v.campi) {
    const t = norm(`${c.testo} ${c.extra || ""}`);
    const k = mancanti.filter((w) => t.includes(w)).length;
    if (k > n) { meglio = c; n = k; }
  }
  if (!meglio) return v.sotto;
  let testo = meglio.testo;
  if (meglio.tipo === "Note") {   // un pezzo delle note attorno alla parola trovata
    const i = norm(testo).indexOf(mancanti.find((w) => norm(testo).includes(w)));
    if (i > 30) testo = "…" + testo.slice(i - 25).replace(/^\S*\s/, "");
  }
  return [v.cliente, `${meglio.tipo}: ${testo}`].filter(Boolean).join(" · ");
}

/** Evidenzia le parole cercate nel testo (già sicuro dopo esc). */
function evidenzia(testo, parole) {
  const s = String(testo || "");
  if (!parole.length) return esc(s);
  const n = norm(s);
  const segna = new Array(s.length).fill(false);
  for (const w of parole) { let i = n.indexOf(w); while (i >= 0 && w) { for (let k = i; k < i + w.length; k++) segna[k] = true; i = n.indexOf(w, i + w.length); } }
  let out = "", aperto = false;
  for (let i = 0; i < s.length; i++) {
    if (segna[i] !== aperto) { out += segna[i] ? "<mark>" : "</mark>"; aperto = segna[i]; }
    out += esc(s[i]);
  }
  return out + (aperto ? "</mark>" : "");
}

/**
 * Attiva la ricerca: bottone nella barra (lente su telefono, "Cerca… Ctrl K" su computer) e scorciatoia da tastiera.
 * moduli = elenco MODULES dell'app (per le pagine).
 */
export function attivaRicerca(store, moduli, profilo = () => ({})) {
  if (document.querySelector(".AppHeader-cerca")) return;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const tasto = mac ? "⌘K" : "Ctrl K";
  const header = document.querySelector(".AppHeader");
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "AppHeader-cerca"; btn.setAttribute("aria-label", "Cerca");
  btn.innerHTML = `${lente}<span class="AppHeader-cerca-testo">Cerca…</span><kbd>${tasto}</kbd>`;
  header.insertBefore(btn, header.querySelector(".AppHeader-right"));

  const dlg = document.createElement("dialog");
  dlg.className = "Ricerca";
  dlg.dataset.navPropria = ""; // i clic sui risultati li gestisce vai(), non core/navigazione.js
  dlg.setAttribute("aria-label", "Ricerca rapida");
  dlg.innerHTML = `
    <div class="Ricerca-box">
      <div class="Ricerca-campo">${lente}
        <input type="search" placeholder="Cerca commesse, contatti, to-do, rimborsi, date…" autocomplete="off" spellcheck="false" enterkeyhint="go" aria-controls="ricerca-risultati" aria-autocomplete="list">
        <button type="button" class="Ricerca-chiudi">Annulla</button>
      </div>
      <div class="Ricerca-risultati" id="ricerca-risultati" role="listbox"></div>
      <div class="Ricerca-piede"><span><kbd>↑</kbd><kbd>↓</kbd> scegli</span><span><kbd>Invio</kbd> apri</span><span><kbd>Esc</kbd> chiudi</span></div>
    </div>`;
  document.body.appendChild(dlg);
  const input = dlg.querySelector("input");
  const lista = dlg.querySelector(".Ricerca-risultati");

  let voci = vociPagine(moduli), dati = [], scelto = 0, visibili = [], clienti = new Map(), fatto = null;

  async function carica() {
    // quattro collezioni, lette solo quando si apre la ricerca (dalla memoria breve se appena lette)
    const [commesse, todo, rimborsi, richieste] = await Promise.all(
      ["commesse", "todo", "rimborsi", "richieste"].map((c) => store.list(c).catch(() => [])));
    dati = vociDati({ commesse, todo, rimborsi, richieste });
    clienti = new Map(commesse.filter((c) => c.nome).map((c) => [c.nome.trim().toLowerCase(), c.cliente || ""]));
    if (dlg.open) disegna();
  }

  function disegna() {
    const q = input.value.trim();
    const parole = norm(q).split(/\s+/).filter(Boolean);
    const gruppi = new Map(GRUPPI.map(([k]) => [k, []]));
    const giorno = q && leggiData(q);
    if (giorno) gruppi.get("giorno").push({ gruppo: "giorno", titolo: `Apri ${lunga(giorno)}`, sotto: "Timesheet", href: `#/presenze?g=${iso(giorno)}`, _p: 99 });
    const tutte = [...voci, ...(parole.length ? dati : [])];
    for (const v of tutte) {
      if (!parole.length) { if (v.gruppo === "pagina" || v.gruppo === "azione") gruppi.get(v.gruppo).push(v); continue; }
      const p = punteggio(v, parole);
      if (p >= 0) gruppi.get(v.gruppo).push({ ...v, _p: p, sotto: motivo(v, parole) });
    }
    visibili = [];
    let html = "";
    for (const [k, nome] of GRUPPI) {
      let el = gruppi.get(k);
      if (!el.length) continue;
      if (parole.length) el = el.sort((a, b) => (a.ordine || 0) - (b.ordine || 0) || b._p - a._p);
      const max = parole.length ? MAX_PER_GRUPPO : 20;
      const mostrati = el.slice(0, max);
      html += `<div class="Ricerca-gruppo"><div class="Ricerca-gruppo-titolo">${nome}${el.length > max ? ` <span>· ${el.length}</span>` : ""}</div>`;
      for (const v of mostrati) {
        const i = visibili.push(v) - 1;
        html += `<a class="Ricerca-voce" role="option" id="rv-${i}" data-i="${i}" href="${esc(v.href)}">
          <span class="Ricerca-icona">${v.icona || ICONE[v.gruppo]}</span>
          <span class="Ricerca-testi"><span class="Ricerca-titolo">${evidenzia(v.titolo, parole)}</span>${v.sotto ? `<span class="Ricerca-sotto">${evidenzia(v.sotto, parole)}</span>` : ""}</span>
          ${v.badge ? `<span class="Label ${v.badge[1]}">${esc(v.badge[0])}</span>` : ""}
          <span class="Ricerca-invio" aria-hidden="true">↵</span>
        </a>`;
      }
      html += "</div>";
    }
    lista.innerHTML = html || `<div class="Ricerca-vuoto">Nessun risultato per “${esc(q)}”.<br><span>Prova con un codice commessa, un cliente o una data (es. 12/11).</span></div>`;
    scelto = Math.min(scelto, Math.max(visibili.length - 1, 0));
    segna();
  }

  function segna() {
    lista.querySelectorAll(".Ricerca-voce").forEach((a) => a.classList.toggle("is-scelta", +a.dataset.i === scelto));
    const a = lista.querySelector(`#rv-${scelto}`);
    input.setAttribute("aria-activedescendant", a ? a.id : "");
    a?.scrollIntoView({ block: "nearest" });
  }

  function apri() {
    if (dlg.open) { input.select(); return; }
    input.value = ""; scelto = 0;
    dlg.showModal();
    fatto = registraPopup(chiudi); // Indietro chiude la ricerca (core/navigazione.js)
    document.documentElement.classList.add("ricerca-aperta");
    disegna();
    input.focus();
    carica();
  }
  function chiudi() { if (dlg.open) dlg.close(); }
  async function vai(i) {
    const v = visibili[i];
    if (!v) return;
    if (!v.pratica) return vaiA(v.href); // chiude la ricerca (e un eventuale dettaglio sotto), poi apre la pagina
    // Rimborsi e richieste: solo il dettaglio, sopra la pagina in cui sei (come dalla Dashboard)
    await chiudiPopup();
    const [tipo, s] = v.pratica;
    const pratiche = location.hash.startsWith("#/richieste") || location.hash.startsWith("#/dashboard") || location.hash === "";
    const aggiorna = () => { if (pratiche) window.dispatchEvent(new Event("gs:ridisegna")); };
    const opz = { store, tolto: aggiorna, rimesso: aggiorna, onStato: aggiorna };
    if (tipo === "rimborsi") apriRimborso(s, { ...opz, clienti });
    else apriRichiesta(s, { ...opz, profilo: profilo() || {} });
  }

  btn.addEventListener("click", apri);
  dlg.addEventListener("close", () => {
    document.documentElement.classList.remove("ricerca-aperta");
    const f = fatto; fatto = null; f?.(); // toglie il passo di cronologia (se non l'ha già fatto Indietro)
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) chiudi(); });
  dlg.querySelector(".Ricerca-chiudi").addEventListener("click", chiudi);
  input.addEventListener("input", () => { scelto = 0; disegna(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); scelto = Math.min(scelto + 1, visibili.length - 1); segna(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); scelto = Math.max(scelto - 1, 0); segna(); }
    else if (e.key === "Enter") { e.preventDefault(); vai(scelto); }
  });
  lista.addEventListener("click", (e) => { const a = e.target.closest(".Ricerca-voce"); if (a) { e.preventDefault(); vai(+a.dataset.i); } });
  lista.addEventListener("mousemove", (e) => { const a = e.target.closest(".Ricerca-voce"); if (a && +a.dataset.i !== scelto) { scelto = +a.dataset.i; segna(); } });

  document.addEventListener("keydown", (e) => {
    const k = e.key?.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "k") { e.preventDefault(); apri(); return; }
    // "/" apre la ricerca quando non si sta scrivendo in un campo
    if (k === "/" && !e.ctrlKey && !e.metaKey && !e.target.closest?.("input, textarea, select, [contenteditable]")) { e.preventDefault(); apri(); }
  });
  return { apri, chiudi };
}

/** Dopo un salto dalla ricerca: porta in vista l'elemento e lo illumina per un attimo. */
export function mostraTrovato(el) {
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.classList.add("is-trovato");
  setTimeout(() => el.classList.remove("is-trovato"), 2600);
}
