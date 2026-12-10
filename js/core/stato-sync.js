// Indicatore dello stato di sincronizzazione (dal 1.19.0, collegato a core/offline.js).
// Stati: "sincronizzato" (online, niente in attesa), "sincronizzazione" (invio in corso),
// "offline" (senza rete, con N modifiche in attesa sul dispositivo).
// Su computer sta in fondo al menu accanto al monogramma; su telefono è una pillola nella barra in alto.
// Solo per provare la grafica: ?sync=offline&attesa=3 (oppure sync=sincronizzazione / sincronizzato) nell'indirizzo.

import { esc } from "./ui.js";

const ICONE = {
  sincronizzato: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4.5 13A3.5 3.5 0 0 1 4 6.04a4.5 4.5 0 0 1 8.73.98A3 3 0 0 1 12 13H4.5Zm6.28-6.22a.75.75 0 0 0-1.06-1.06L7.25 8.19 6.28 7.22a.75.75 0 0 0-1.06 1.06l1.5 1.5a.75.75 0 0 0 1.06 0l3-3Z"/></svg>`,
  sincronizzazione: `<svg class="SyncStato-gira" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M8 2.5a5.5 5.5 0 0 0-5.04 3.3.75.75 0 1 1-1.37-.6A7 7 0 0 1 13.5 4.1V2.75a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-.75.75h-3.5a.75.75 0 0 1 0-1.5h1.6A5.5 5.5 0 0 0 8 2.5Zm5.6 7.1a.75.75 0 0 1 .39.98A7 7 0 0 1 2.5 11.9v1.35a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 1.75 9h3.5a.75.75 0 0 1 0 1.5h-1.6a5.5 5.5 0 0 0 8.97-1.3.75.75 0 0 1 .98-.6Z"/></svg>`,
  offline: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M1.22 1.22a.75.75 0 0 1 1.06 0l12.5 12.5a.75.75 0 1 1-1.06 1.06l-.79-.78H4.5A3.5 3.5 0 0 1 3.3 7.22L1.22 5.13a.75.75 0 0 1 0-1.06Zm4.1 1.6A4.5 4.5 0 0 1 12.73 7 3 3 0 0 1 14.6 11.6L5.32 2.82Z"/></svg>`,
};

const MODULI = { presenze: "Timesheet", todo: "To-do", commesse: "Commesse", rimborsi: "Rimborso km", richieste: "Richieste", profilo: "Profilo" };
const AZIONI = { set: "salvato", update: "modificato", remove: "eliminato" };
const GIORNI = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];

let store = null;

// Esempio finto, solo per l'anteprima con ?sync=
const ESEMPIO = [
  { name: "presenze", tipo: "set", id: "2026-12-10", dati: { ore: 8, commessa: "24-117" } },
  { name: "todo", tipo: "update", id: "x", dati: { titolo: "Inviare offerta revisione impianto" } },
  { name: "rimborsi", tipo: "set", id: "y", dati: { titolo: "Bologna – Imola" } },
  { name: "commesse", tipo: "update", id: "25-003", dati: { nome: "25-003" } },
];

function leggiStato() {
  const p = new URLSearchParams(location.search);
  const forzato = p.get("sync");
  if (forzato) {
    const attesa = forzato === "sincronizzato" ? 0 : Number(p.get("attesa") ?? 3) || 0;
    return { stato: forzato, attesa, coda: ESEMPIO.slice(0, attesa), ultima: new Date().setHours(16, 41, 0, 0) };
  }
  return store?.statoSync ? store.statoSync() : null;
}

const modifiche = (n) => `${n} ${n === 1 ? "modifica" : "modifiche"}`;
const ora = (t) => new Date(t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
function quando(t) {
  if (!t) return "mai";
  const d = new Date(t), oggi = new Date();
  if (d.toDateString() === oggi.toDateString()) return `oggi alle ${ora(t)}`;
  return `${d.toLocaleDateString("it-IT", { day: "numeric", month: "short" })} alle ${ora(t)}`;
}

function testi({ stato, attesa }) {
  if (stato === "offline") return {
    tit: "Offline",
    sub: attesa ? `${modifiche(attesa)} in attesa` : "nessuna modifica in attesa",
    corto: attesa ? `Offline · ${attesa}` : "Offline",
  };
  if (stato === "sincronizzazione") return { tit: "Sincronizzazione…", sub: `invio di ${modifiche(attesa)}`, corto: "Sincronizzo…" };
  return { tit: "Sincronizzato", sub: "online · tutto salvato", corto: "Sincronizzato" };
}

function descrivi(op) {
  const d = op.dati || {};
  let cosa = d.titolo || d.oggetto || d.nome || "";
  if (op.name === "presenze" && /^\d{4}-\d{2}-\d{2}$/.test(op.id)) {
    const g = new Date(op.id + "T12:00");
    cosa = `${GIORNI[g.getDay()]} ${op.id.slice(8)}/${op.id.slice(5, 7)}${d.ore != null ? ` · ${String(d.ore).replace(".", ",")} h` : ""}${d.commessa ? `, ${d.commessa}` : ""}`;
  }
  const azione = op.tipo === "update" && d.fatto === true ? "completato" : op.tipo === "update" && d.fatto === false ? "riaperto" : AZIONI[op.tipo] || op.tipo;
  return `${cosa ? cosa + " · " : ""}${azione}`;
}

function pannello(s) {
  const t = testi(s);
  const ops = s.coda || [];
  const righe = ops.slice(0, 6).map((op) =>
    `<li><span class="SyncPop-mod">${esc(MODULI[op.name] || op.name)}</span><span class="SyncPop-cosa">${esc(descrivi(op))}</span></li>`).join("")
    + (ops.length > 6 ? `<li><span class="SyncPop-cosa">e altre ${ops.length - 6}</span></li>` : "");
  const nota = s.stato === "offline"
    ? (s.attesa ? "Le modifiche sono salvate su questo dispositivo e verranno inviate appena torna la rete." : "Puoi continuare a lavorare: le modifiche restano su questo dispositivo e si inviano appena torna la rete.")
    : s.stato === "sincronizzazione" ? "Invio in corso: lascia l'app aperta finché non vedi “Sincronizzato”."
    : "Tutti i dati sono salvati online.";
  return `
    <div class="SyncPop" role="dialog" aria-label="Stato della sincronizzazione">
      <div class="SyncPop-head is-${s.stato}">${ICONE[s.stato]}<strong>${t.tit}</strong></div>
      <p class="SyncPop-nota">${nota}</p>
      ${s.errore ? `<p class="SyncPop-nota SyncPop-errore">${esc(s.errore)}</p>` : ""}
      ${righe ? `<div class="SyncPop-label">${s.stato === "offline" ? "In attesa" : "In invio"}</div><ul class="SyncPop-lista">${righe}</ul>` : ""}
      <div class="SyncPop-foot">
        <span>Ultima sincronizzazione: ${quando(s.ultima)}</span>
        ${s.stato === "sincronizzato" ? "" : `<button type="button" class="btn btn-sm SyncPop-riprova" ${s.stato === "offline" ? "disabled" : ""}>Riprova ora</button>`}
      </div>
    </div>`;
}

export function htmlStatoSync() {
  const s = leggiStato();
  if (!s) return "";   // modalità locale: niente da sincronizzare
  const t = testi(s);
  return `
    <span class="SyncWrap">
      <button type="button" class="SyncStato is-${s.stato}" aria-haspopup="dialog" aria-expanded="false" title="${t.tit} · ${t.sub}">
        <span class="SyncStato-ico">${ICONE[s.stato]}</span>
        <span class="SyncStato-testo">
          <span class="SyncStato-tit">${t.tit}</span>
          <span class="SyncStato-sub">${t.sub}</span>
        </span>
        <span class="SyncStato-corto">${t.corto}</span>
      </button>
      ${pannello(s)}
    </span>`;
}

// Ridisegna l'indicatore tenendo aperto il pannello se lo era
function ridisegna() {
  document.querySelectorAll(".SyncWrap").forEach((w) => {
    const aperto = w.classList.contains("is-open");
    const nuovo = document.createElement("span");
    nuovo.innerHTML = htmlStatoSync();
    const el = nuovo.firstElementChild;
    if (!el) { w.remove(); return; }
    if (aperto) { el.classList.add("is-open"); el.querySelector(".SyncStato").setAttribute("aria-expanded", "true"); }
    w.replaceWith(el);
  });
}

let attivo = false;
export function attivaStatoSync(s) {
  if (attivo) return;
  attivo = true;
  store = s;
  store?.onStatoSync?.(ridisegna);
  document.addEventListener("click", (e) => {
    if (e.target.closest(".SyncPop-riprova")) { store?.sincronizzaOra?.(); return; }
    if (e.target.closest(".SyncPop")) return;
    const btn = e.target.closest(".SyncStato");
    document.querySelectorAll(".SyncWrap.is-open").forEach((w) => {
      if (!btn || !w.contains(btn)) { w.classList.remove("is-open"); w.querySelector(".SyncStato").setAttribute("aria-expanded", "false"); }
    });
    if (btn) {
      const w = btn.closest(".SyncWrap");
      const aperto = w.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(aperto));
    }
  });
}
