// Promemoria scadenze: attività aperte scadute, in scadenza oggi o domani.
// Usato dalla Dashboard (striscia in alto) e dal menu (numero accanto a "To-do").
import { esc } from "./ui.js";

export const bell = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 16a2 2 0 0 0 1.985-1.75c.017-.137-.097-.25-.235-.25h-3.5c-.138 0-.252.113-.235.25A2 2 0 0 0 8 16ZM3 5a5 5 0 0 1 10 0v2.947c0 .05.015.098.042.139l1.703 2.555A1.519 1.519 0 0 1 13.482 13H2.518a1.516 1.516 0 0 1-1.263-2.36l1.703-2.554A.255.255 0 0 0 3 7.947Zm5-3.5A3.5 3.5 0 0 0 4.5 5v2.947c0 .346-.102.683-.294.97l-1.703 2.556a.017.017 0 0 0-.003.01l.001.006c0 .002.002.004.004.006l.006.004.007.001h10.964l.007-.001.006-.004.004-.006.001-.007a.017.017 0 0 0-.003-.01l-1.703-2.554a1.745 1.745 0 0 1-.294-.97V5A3.5 3.5 0 0 0 8 1.5Z"/></svg>';

export const chiudi = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z"/></svg>';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Divide le attività aperte con scadenza in scadute / oggi / domani
export function scadenzeVicine(todo, now = new Date()) {
  const oggi = iso(now);
  const domani = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const aperte = (todo || []).filter((t) => t && t.titolo && !t.fatto && t.scadenza);
  const ord = (a, b) => a.scadenza.localeCompare(b.scadenza) || (a.creato || 0) - (b.creato || 0);
  return {
    oggi, domani,
    scadute: aperte.filter((t) => t.scadenza < oggi).sort(ord),
    perOggi: aperte.filter((t) => t.scadenza === oggi).sort(ord),
    perDomani: aperte.filter((t) => t.scadenza === domani).sort(ord),
  };
}

// Numero accanto alla voce "To-do" del menu: scadute + oggi + domani.
// Rosso se c'è qualcosa di scaduto o per oggi, neutro se solo domani.
let ultimo = { n: 0, urgente: false };
export function aggiornaBadgeTodo(todo) {
  if (todo) {
    const s = scadenzeVicine(todo);
    ultimo = { n: s.scadute.length + s.perOggi.length + s.perDomani.length, urgente: s.scadute.length + s.perOggi.length > 0 };
  }
  // Su telefono il menu è chiuso dietro al logo: un pallino sul logo avvisa che c'è qualcosa
  document.querySelector(".AppHeader-logo")?.classList.toggle("has-promemoria", ultimo.urgente);
  const voce = document.querySelector('#module-nav a[href="#/todo"]');
  if (!voce) return;
  voce.querySelector(".nav-badge")?.remove();
  if (!ultimo.n) return;
  voce.insertAdjacentHTML("beforeend",
    `<span class="nav-badge ${ultimo.urgente ? "is-urgente" : ""}" title="Attività scadute o in scadenza entro domani">${ultimo.n}</span>`);
}

// Testo riassuntivo: "2 scadono oggi, 1 domani · 1 già scaduta"
export function riassunto(s) {
  const parti = [];
  if (s.perOggi.length) parti.push(`${s.perOggi.length} ${s.perOggi.length === 1 ? "scade" : "scadono"} oggi`);
  if (s.perDomani.length) parti.push(`${s.perDomani.length} domani`);
  let testo = parti.length ? `${parti.join(", ")}` : "";
  if (s.scadute.length) testo += `${testo ? " · " : ""}${s.scadute.length} già scadut${s.scadute.length === 1 ? "a" : "e"}`;
  const n = s.scadute.length + s.perOggi.length + s.perDomani.length;
  return { n, testo: `${n === 1 ? "Un'attività" : `${n} attività`}: ${testo}` };
}

const CHIAVE = "gs:promemoria-nascosto";
export const nascostoOggi = (oggi) => localStorage.getItem(CHIAVE) === oggi;
export const nascondiOggi = (oggi) => localStorage.setItem(CHIAVE, oggi);

export function htmlVoce(t, tipo, fmtData) {
  const lbl = { scaduta: ["Label--danger", `Scaduta ${fmtData(t.scadenza)}`], oggi: ["Label--attention", "Oggi"], domani: ["Label--accent", "Domani"] }[tipo];
  return `<a class="promemoria-voce" href="#/todo?filtro=scadenza"><span class="Label ${lbl[0]}">${esc(lbl[1])}</span><span class="text-truncate">${esc(t.titolo)}</span></a>`;
}
