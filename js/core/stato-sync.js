// Indicatore dello stato di sincronizzazione (dal 1.19.0, collegato a core/offline.js).
// Stati: "sincronizzato" (online, niente in attesa), "sincronizzazione" (invio in corso),
// "offline" (senza rete, con N modifiche in attesa sul dispositivo).
// Su computer sta in fondo al menu accanto al monogramma; su telefono è una pillola nella barra in alto.
// Dal 1.27.0 mostra anche Google Drive: collegato o no, e i file in caricamento, che contano
// come "sincronizzazione" finché non sono arrivati su Drive.
// Solo per provare la grafica: ?sync=offline&attesa=3 (oppure sync=sincronizzazione / sincronizzato) nell'indirizzo,
// e ?drive=collegato / scollegato / caricamento.

import { esc, flash } from "./ui.js";
import { caricamentiDrive, onDrive } from "./drive.js";

const ICONE = {
  drive: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M5.6 1.75h4.8l4.85 8.4-2.4 4.1H3.15L.75 10.15l4.85-8.4Zm.87 1.5L2.48 10.15l1.53 2.6 3.99-6.9-1.53-2.6Zm3.06 0H9.5l4.02 6.9H10.4L6.5 3.25h3.03ZM8.87 7.35l-2.95 5.4h6.17l-1.6-2.6H9.94L8.87 7.35Z"/></svg>`,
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

function leggiDb(p) {
  const forzato = p.get("sync");
  if (forzato) {
    const attesa = forzato === "sincronizzato" ? 0 : Number(p.get("attesa") ?? 3) || 0;
    return { stato: forzato, attesa, coda: ESEMPIO.slice(0, attesa), ultima: new Date().setHours(16, 41, 0, 0) };
  }
  return store?.statoSync ? store.statoSync() : null;
}

/** null se l'app non usa Drive (modalità locale), altrimenti { collegato, scade, file: [{nome, p}] } */
function leggiDrive(p) {
  const f = p.get("drive");
  if (f) return {
    collegato: f !== "scollegato",
    scade: f === "rinnovo" ? null : new Date().setHours(17, 31, 0, 0),
    file: f === "caricamento" ? [{ nome: "SIVIERO_RIMBORSO_KM_20261210.pdf", p: 0.62 }] : [],
  };
  if (typeof store?.collegaDrive !== "function") return null;
  return { collegato: !!(store.driveCollegato?.() || store.driveTokenSalvato()), scade: store.driveScade?.(), file: caricamentiDrive() };
}

/** Stato di Drive per il Profilo (stessa fonte dell'indicatore, anteprima ?drive= compresa). */
export const statoDrive = () => leggiDrive(new URLSearchParams(location.search));
export const iconaDrive = (px = 14) => ICONE.drive.replace(/width="14" height="14"/, `width="${px}" height="${px}"`);

function leggiStato() {
  const p = new URLSearchParams(location.search);
  const s = leggiDb(p);
  if (!s) return null;
  const drive = leggiDrive(p);
  // Un caricamento su Drive in corso è una sincronizzazione (se c'è rete)
  const stato = s.stato === "sincronizzato" && drive?.file.length ? "sincronizzazione" : s.stato;
  return { ...s, stato, drive };
}

const modifiche = (n) => `${n} ${n === 1 ? "modifica" : "modifiche"}`;
const ora = (t) => new Date(t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
function quando(t) {
  if (!t) return "mai";
  const d = new Date(t), oggi = new Date();
  if (d.toDateString() === oggi.toDateString()) return `oggi alle ${ora(t)}`;
  return `${d.toLocaleDateString("it-IT", { day: "numeric", month: "short" })} alle ${ora(t)}`;
}

const nFile = (n) => `${n} file`;
const perc = (file) => Math.round(file.reduce((t, f) => t + f.p, 0) / file.length * 100);

function testi({ stato, attesa, drive }) {
  if (stato === "offline") return {
    tit: "Offline",
    sub: attesa ? `${modifiche(attesa)} in attesa` : "nessuna modifica in attesa",
    corto: attesa ? `Offline · ${attesa}` : "Offline",
  };
  const file = drive?.file || [];
  if (stato === "sincronizzazione") {
    const sub = file.length && attesa ? `invio di ${modifiche(attesa)} e ${nFile(file.length)}`
      : file.length ? `${file.length === 1 ? "file" : nFile(file.length)} su Drive${perc(file) ? ` · ${perc(file)}%` : "…"}`
      : `invio di ${modifiche(attesa)}`;
    return { tit: "Sincronizzazione…", sub, corto: "Sincronizzo…" };
  }
  const sub = !drive ? "online · tutto salvato" : drive.collegato ? "Drive collegato" : "Drive non collegato";
  return { tit: "Sincronizzato", sub, corto: "Sincronizzato" };
}

// Riquadro Google Drive nel pannello: stato del collegamento e file in caricamento
function sezioneDrive(s) {
  const d = s.drive;
  if (!d) return "";
  const file = d.file.map((f) =>
    `<li><span class="SyncPop-mod">${esc(f.nome)}</span><span class="SyncPop-cosa">${f.p > 0 ? `caricato al ${Math.round(f.p * 100)}%` : "in caricamento…"}</span></li>`).join("");
  return `
    <div class="SyncPop-label">Google Drive</div>
    <div class="SyncPop-drive ${d.collegato ? "is-collegato" : ""}">
      ${ICONE.drive}
      <span class="SyncPop-drive-testo">${d.collegato
        ? `<strong>Collegato</strong> <span>${d.scade ? `· si rinnova da solo dopo le ${ora(d.scade)}` : "· si rinnova al prossimo salvataggio"}</span>`
        : `<strong>Non collegato</strong> <span>· si collega al primo salvataggio</span>`}</span>
      ${d.collegato ? "" : `<button type="button" class="btn btn-sm SyncPop-collega">Collega</button>`}
    </div>
    ${file ? `<ul class="SyncPop-lista SyncPop-lista-drive">${file}</ul>` : ""}`;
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
    : s.stato === "sincronizzazione" && !s.attesa ? "Caricamento su Drive in corso: lascia l'app aperta finché non vedi “Sincronizzato”."
    : s.stato === "sincronizzazione" ? "Invio in corso: lascia l'app aperta finché non vedi “Sincronizzato”."
    : "Tutti i dati sono salvati online.";
  return `
    <div class="SyncPop" role="dialog" aria-label="Stato della sincronizzazione">
      <div class="SyncPop-head is-${s.stato}">${ICONE[s.stato]}<strong>${t.tit}</strong></div>
      <p class="SyncPop-nota">${nota}</p>
      ${s.errore ? `<p class="SyncPop-nota SyncPop-errore">${esc(s.errore)}</p>` : ""}
      ${righe ? `<div class="SyncPop-label">${s.stato === "offline" ? "In attesa" : "In invio"}</div><ul class="SyncPop-lista">${righe}</ul>` : ""}
      ${sezioneDrive(s)}
      <div class="SyncPop-foot">
        <span>Ultima sincronizzazione: ${quando(s.ultima)}</span>
        ${s.stato === "sincronizzato" || !s.attesa ? "" : `<button type="button" class="btn btn-sm SyncPop-riprova" ${s.stato === "offline" ? "disabled" : ""}>Riprova ora</button>`}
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
  onDrive(ridisegna);
  // L'accesso a Drive scade da solo (~50 minuti): controllo ogni 30 secondi
  const chiave = () => `${!!store?.driveCollegato?.()}|${!!store?.driveTokenSalvato?.()}`;
  let collegato = chiave();
  setInterval(() => {
    const ora = chiave();
    if (ora !== collegato) { collegato = ora; ridisegna(); }
  }, 30e3);
  document.addEventListener("click", async (e) => {
    if (e.target.closest(".SyncPop-riprova")) { store?.sincronizzaOra?.(); return; }
    if (e.target.closest(".SyncPop-collega")) {
      try { await store.collegaDrive(); collegato = chiave(); }
      catch (err) { if (err?.code !== "auth/popup-closed-by-user") flash("Drive non collegato: " + (err.code || err.message), "error", 9000); }
      return;
    }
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
