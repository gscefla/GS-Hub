// Suggerimenti per i campi "commessa": cercano sia nel codice/nome della commessa sia nel cliente
// (es. scrivendo "isol" compare "326174 · ISOLDESIGN"). Scegliendo un suggerimento il campo riceve il codice.
// Si attiva una volta sola (app.js) e vale per ogni <input data-commessa="id-datalist">:
// l'elenco unisce le commesse salvate (con il cliente) e le voci del datalist indicato (commesse già usate).

import { esc } from "./ui.js";

const MAX = 8;
const VALIDITA_MS = 20000;
let store = null;
let cache = { quando: 0, lista: [] };
let box = null, campo = null, voci = [], attiva = -1;

async function commesseSalvate() {
  if (Date.now() - cache.quando < VALIDITA_MS) return cache.lista;
  try {
    const lista = await store.list("commesse");
    cache = { quando: Date.now(), lista: lista.filter((c) => c.nome).map((c) => ({ nome: c.nome.trim(), cliente: (c.cliente || "").trim(), stato: c.stato })) };
  } catch (e) { console.warn("Commesse non caricate", e); }
  return cache.lista;
}

function elenco(input) {
  const out = new Map();
  for (const c of cache.lista) out.set(c.nome.toLowerCase(), c);
  const dl = input.dataset.commessa && document.getElementById(input.dataset.commessa);
  if (dl) for (const o of dl.querySelectorAll("option")) {
    const n = (o.value || "").trim();
    if (n && !out.has(n.toLowerCase())) out.set(n.toLowerCase(), { nome: n, cliente: "" });
  }
  return [...out.values()];
}

const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Filtra: tutte le parole scritte devono comparire nel codice o nel cliente. Prima quelle che iniziano col testo. */
export function filtraCommesse(lista, testo) {
  const parole = norm(testo).split(/\s+/).filter(Boolean);
  const punteggio = (c) => {
    const n = norm(c.nome), cl = norm(c.cliente);
    if (!parole.every((p) => n.includes(p) || cl.includes(p))) return -1;
    const p0 = parole[0] || "";
    return (n.startsWith(p0) ? 3 : cl.startsWith(p0) ? 2 : 1) + (c.stato === "chiusa" ? -0.5 : 0);
  };
  return lista.map((c) => [c, punteggio(c)]).filter(([, s]) => s >= 0)
    .sort((a, b) => b[1] - a[1] || a[0].nome.localeCompare(b[0].nome, "it")).map(([c]) => c);
}

function evidenzia(testo, parole) {
  let html = esc(testo);
  for (const p of parole) {
    if (!p) continue;
    const i = norm(testo).indexOf(p);
    if (i >= 0) { html = `${esc(testo.slice(0, i))}<mark>${esc(testo.slice(i, i + p.length))}</mark>${esc(testo.slice(i + p.length))}`; break; }
  }
  return html;
}

// ---- Cliente mostrato accanto al campo (sotto o a destra, secondo lo spazio) ----
function clienteDiCampo(input) {
  const k = input.value.trim().toLowerCase();
  return (k && cache.lista.find((c) => c.nome.toLowerCase() === k)?.cliente) || "";
}
function aggiornaHint(input) {
  // Campo e cliente stanno in un contenitore: su computer affiancati (campo corto), su telefono il cliente va sotto.
  let wrap = input.parentElement;
  if (!wrap.classList.contains("sc-wrap")) {
    const aveva = document.activeElement === input, sel = aveva ? [input.selectionStart, input.selectionEnd] : null;
    wrap = document.createElement("span");
    wrap.className = "sc-wrap";
    input.before(wrap); wrap.append(input);
    if (aveva) { input.focus(); try { input.setSelectionRange(...sel); } catch { /* niente */ } }
  }
  let hint = wrap.querySelector(":scope > .sc-hint");
  if (!hint) {
    hint = document.createElement("span");
    hint.className = "sc-hint";
    wrap.append(hint);
  }
  const cl = clienteDiCampo(input);
  if (hint.textContent !== cl) { hint.textContent = cl; hint.title = cl; } // evita di riattivare l'observer a vuoto
  if (hint.hidden !== !cl) hint.hidden = !cl;
}
async function aggiornaHints() {
  const campi = [...document.querySelectorAll("input[data-commessa]")];
  if (!campi.length) return;
  campi.forEach((el) => { if (!el.parentElement.classList.contains("sc-wrap")) aggiornaHint(el); }); // subito, senza aspettare il caricamento
  // le commesse si caricano solo la prima volta (o dopo un cambio pagina), non a ogni modifica della pagina
  if (!cache.quando) await commesseSalvate();
  campi.forEach(aggiornaHint);
}

function chiudi() { if (box) box.hidden = true; voci = []; attiva = -1; }

function posiziona() {
  const r = campo.getBoundingClientRect();
  box.style.left = `${r.left + window.scrollX}px`;
  box.style.top = `${r.bottom + window.scrollY + 2}px`;
  box.style.minWidth = `${Math.max(r.width, 220)}px`;
}

function mostra() {
  if (!campo) return;
  const testo = campo.value.trim();
  voci = filtraCommesse(elenco(campo), testo).slice(0, MAX);
  if (!voci.length || (voci.length === 1 && voci[0].nome.toLowerCase() === testo.toLowerCase())) { chiudi(); return; }
  if (!box) {
    box = document.createElement("div");
    box.className = "sc-box"; box.setAttribute("role", "listbox");
    document.body.appendChild(box);
    box.addEventListener("mousedown", (e) => e.preventDefault()); // non perdere il focus del campo
    box.addEventListener("click", (e) => { const v = e.target.closest(".sc-voce"); if (v) scegli(Number(v.dataset.i)); });
  }
  const parole = norm(testo).split(/\s+/).filter(Boolean);
  attiva = -1;
  box.innerHTML = voci.map((c, i) => `<div class="sc-voce" role="option" data-i="${i}">
      <span class="sc-nome">${evidenzia(c.nome, parole)}</span>${c.cliente ? `<span class="sc-cliente">${evidenzia(c.cliente, parole)}</span>` : ""}</div>`).join("");
  box.hidden = false;
  posiziona();
}

function evidenziaAttiva() {
  box.querySelectorAll(".sc-voce").forEach((el, i) => el.classList.toggle("is-attiva", i === attiva));
  box.querySelector(".is-attiva")?.scrollIntoView({ block: "nearest" });
}

function scegli(i) {
  const c = voci[i];
  if (!c || !campo) return;
  campo.value = c.nome;
  aggiornaHint(campo);
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.dispatchEvent(new Event("change", { bubbles: true }));
  chiudi();
}

/** Da chiamare una volta, dopo il login. */
export function attivaSuggerimentiCommesse(s) {
  store = s; cache = { quando: 0, lista: [] };
  aggiornaHints();
  if (attivaSuggerimentiCommesse.fatto) return;
  attivaSuggerimentiCommesse.fatto = true;
  document.addEventListener("focusin", async (e) => {
    const el = e.target.closest?.("input[data-commessa]");
    if (!el) return;
    campo = el;
    await commesseSalvate();
    if (document.activeElement === el) mostra();
  });
  document.addEventListener("input", (e) => {
    if (e.target.matches?.("input[data-commessa]")) aggiornaHint(e.target);
    if (e.target === campo && e.isTrusted) mostra();
  });
  let attesa = null;
  new MutationObserver(() => { clearTimeout(attesa); attesa = setTimeout(aggiornaHints, 30); })
    .observe(document.body, { childList: true, subtree: true });
  document.addEventListener("focusout", (e) => { if (e.target === campo) setTimeout(() => { if (document.activeElement !== campo) { chiudi(); campo = null; } }, 120); });
  document.addEventListener("keydown", (e) => {
    if (e.target !== campo || !box || box.hidden || !voci.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); attiva = (attiva + 1) % voci.length; evidenziaAttiva(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); attiva = (attiva - 1 + voci.length) % voci.length; evidenziaAttiva(); }
    else if (e.key === "Enter" && attiva >= 0) { e.preventDefault(); scegli(attiva); }
    else if (e.key === "Escape") chiudi();
    else if (e.key === "Tab" && attiva >= 0) scegli(attiva);
  });
  window.addEventListener("resize", () => { if (box && !box.hidden && campo) posiziona(); });
  document.addEventListener("scroll", () => { if (box && !box.hidden && campo) posiziona(); }, true);
  window.addEventListener("hashchange", () => { chiudi(); cache.quando = 0; });
}
