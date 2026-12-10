// Indicatore dello stato di sincronizzazione (ANTEPRIMA: solo grafica, il motore offline non c'è ancora).
// Stati: "sincronizzato" (online, niente in attesa), "sincronizzazione" (invio in corso),
// "offline" (senza rete, con N modifiche in attesa sul dispositivo).
// Per provarlo: aggiungi all'indirizzo ?sync=offline&attesa=3 (oppure sync=sincronizzazione / sincronizzato).
// Senza parametri segue solo navigator.onLine, con 0 modifiche in attesa.

const ICONE = {
  sincronizzato: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4.5 13A3.5 3.5 0 0 1 4 6.04a4.5 4.5 0 0 1 8.73.98A3 3 0 0 1 12 13H4.5Zm6.28-6.22a.75.75 0 0 0-1.06-1.06L7.25 8.19 6.28 7.22a.75.75 0 0 0-1.06 1.06l1.5 1.5a.75.75 0 0 0 1.06 0l3-3Z"/></svg>`,
  sincronizzazione: `<svg class="SyncStato-gira" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M8 2.5a5.5 5.5 0 0 0-5.04 3.3.75.75 0 1 1-1.37-.6A7 7 0 0 1 13.5 4.1V2.75a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-.75.75h-3.5a.75.75 0 0 1 0-1.5h1.6A5.5 5.5 0 0 0 8 2.5Zm5.6 7.1a.75.75 0 0 1 .39.98A7 7 0 0 1 2.5 11.9v1.35a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 1.75 9h3.5a.75.75 0 0 1 0 1.5h-1.6a5.5 5.5 0 0 0 8.97-1.3.75.75 0 0 1 .98-.6Z"/></svg>`,
  offline: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M1.22 1.22a.75.75 0 0 1 1.06 0l12.5 12.5a.75.75 0 1 1-1.06 1.06l-.79-.78H4.5A3.5 3.5 0 0 1 3.3 7.22L1.22 5.13a.75.75 0 0 1 0-1.06Zm4.1 1.6A4.5 4.5 0 0 1 12.73 7 3 3 0 0 1 14.6 11.6L5.32 2.82Z"/></svg>`,
};

function leggiStato() {
  const p = new URLSearchParams(location.search);
  const forzato = p.get("sync");
  const attesa = Number(p.get("attesa") ?? 3) || 0;
  if (forzato === "offline") return { stato: "offline", attesa };
  if (forzato === "sincronizzazione") return { stato: "sincronizzazione", attesa: attesa || 3 };
  if (forzato === "sincronizzato") return { stato: "sincronizzato", attesa: 0 };
  return navigator.onLine ? { stato: "sincronizzato", attesa: 0 } : { stato: "offline", attesa: 0 };
}

const modifiche = (n) => `${n} ${n === 1 ? "modifica" : "modifiche"}`;

function testi({ stato, attesa }) {
  if (stato === "offline") return {
    tit: "Offline",
    sub: attesa ? `${modifiche(attesa)} in attesa` : "nessuna modifica in attesa",
    corto: attesa ? `Offline · ${attesa}` : "Offline",
  };
  if (stato === "sincronizzazione") return { tit: "Sincronizzazione…", sub: `invio di ${modifiche(attesa)}`, corto: "Sincronizzo…" };
  return { tit: "Sincronizzato", sub: "online · tutto salvato", corto: "Sincronizzato" };
}

// Elenco finto delle modifiche in attesa, solo per l'anteprima del pannello
const ESEMPIO = [
  ["Timesheet", "giovedì 10/12 · 8 h, commessa 24-117"],
  ["To-do", "“Inviare offerta revisione impianto” completato"],
  ["Rimborsi km", "nuovo viaggio Bologna – Imola, 68 km"],
  ["Commesse", "nota aggiunta a 25-003"],
];

function pannello(s) {
  const t = testi(s);
  const righe = ESEMPIO.slice(0, s.attesa).map(([mod, cosa]) =>
    `<li><span class="SyncPop-mod">${mod}</span><span class="SyncPop-cosa">${cosa}</span></li>`).join("");
  const nota = s.stato === "offline"
    ? "Le modifiche sono salvate su questo dispositivo e verranno inviate appena torna la rete."
    : s.stato === "sincronizzazione" ? "Invio in corso: non chiudere l'app finché non vedi “Sincronizzato”."
    : "Tutti i dati sono salvati online.";
  return `
    <div class="SyncPop" role="dialog" aria-label="Stato della sincronizzazione">
      <div class="SyncPop-head is-${s.stato}">${ICONE[s.stato]}<strong>${t.tit}</strong></div>
      <p class="SyncPop-nota">${nota}</p>
      ${righe ? `<div class="SyncPop-label">${s.stato === "offline" ? "In attesa" : "In invio"}</div><ul class="SyncPop-lista">${righe}</ul>` : ""}
      <div class="SyncPop-foot">
        <span>Ultima sincronizzazione: oggi alle ${s.stato === "sincronizzato" ? "17:52" : "16:41"}</span>
        ${s.stato === "sincronizzato" ? "" : `<button class="btn btn-sm" ${s.stato === "offline" ? "disabled" : ""}>Riprova ora</button>`}
      </div>
    </div>`;
}

export function htmlStatoSync() {
  const s = leggiStato();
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

// Apri/chiudi il pannello dei dettagli (una sola volta per pagina)
let attivo = false;
export function attivaStatoSync() {
  if (attivo) return;
  attivo = true;
  document.addEventListener("click", (e) => {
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
  const ridisegna = () => document.querySelectorAll(".SyncWrap").forEach((w) => { w.outerHTML = htmlStatoSync(); });
  addEventListener("online", ridisegna);
  addEventListener("offline", ridisegna);
}
