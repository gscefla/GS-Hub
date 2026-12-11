// Piccoli helper di interfaccia condivisi dai moduli.

export function h(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/** Titolo di pagina uniforme: icona del modulo, titolo e azioni a destra. */
export function titoloPagina(titolo, icona = "", azioni = "") {
  return `<div class="PageHead">${icona ? `<span class="PageHead-icon" aria-hidden="true">${icona}</span>` : ""}<h1 class="PageHead-title">${esc(titolo)}</h1><span class="spacer"></span>${azioni}</div>`;
}

/** Id nuovo per un documento: tempo + caso (es. "mj0k2x1a9f3"). */
export const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function flash(msg, type = "info", ms = 3500) {
  const area = document.getElementById("flash-area");
  const el = h(`<div class="flash ${type === "info" ? "" : "flash-" + type}">${esc(msg)}</div>`);
  area.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/**
 * Avviso con il tasto "Annulla" (sostituisce le conferme a due tocchi).
 * L'azione è già fatta quando compare; "Annulla" chiama annulla() per rimetterla com'era.
 * Allo scadere (o se lo chiudi) chiama definitivo(): lì vanno i passi che non si possono
 * rimettere, come spostare un file nel cestino di Drive. Il tempo si ferma col mouse sopra.
 */
export function annullabile(msg, annulla, { ms = 6000, definitivo } = {}) {
  const area = document.getElementById("flash-area");
  // un solo avviso "Annulla" alla volta: il precedente diventa definitivo
  area.querySelectorAll(".flash-undo").forEach((x) => x._chiudi?.());
  const el = h(`<div class="flash flash-undo" role="status">
    <span class="flash-undo-msg">${esc(msg)}</span>
    <button type="button" class="flash-undo-btn">Annulla</button>
    <button type="button" class="flash-undo-x" aria-label="Chiudi">&times;</button>
    <span class="flash-undo-bar" style="animation-duration:${ms}ms"></span>
  </div>`);
  let finito = false, resto = ms, inizio = Date.now(), timer;
  const chiudi = (fn) => {
    if (finito) return; finito = true; clearTimeout(timer);
    el.classList.add("is-uscita"); setTimeout(() => el.remove(), 180);
    Promise.resolve(fn?.()).catch((err) => { console.error(err); flash("Operazione non riuscita: " + (err.code || err.message), "error"); });
  };
  el._chiudi = () => chiudi(definitivo);
  const avvia = () => { inizio = Date.now(); timer = setTimeout(() => chiudi(definitivo), resto); };
  el.addEventListener("mouseenter", () => { clearTimeout(timer); resto -= Date.now() - inizio; el.classList.add("is-pausa"); });
  el.addEventListener("mouseleave", () => { el.classList.remove("is-pausa"); avvia(); });
  // la pagina su cui è nata l'azione: se nel frattempo hai cambiato pagina, dopo Annulla si ridisegna quella attuale
  const pagina = document.querySelector("#app > div");
  el.querySelector(".flash-undo-btn").addEventListener("click", () => chiudi(async () => {
    await annulla();
    if (pagina && !pagina.isConnected) window.dispatchEvent(new Event("gs:ridisegna"));
    flash("Ripristinato.", "success", 2000);
  }));
  el.querySelector(".flash-undo-x").addEventListener("click", () => chiudi(definitivo));
  area.appendChild(el);
  avvia();
  return el;
}

// Monogramma circolare dell'utente: iniziali di nome e cognome.
export function iniziali(nome) {
  const parti = String(nome || "").trim().split(/\s+/).filter(Boolean);
  if (!parti.length) return "?";
  const prima = parti[0][0], ultima = parti.length > 1 ? parti[parti.length - 1][0] : (parti[0][1] || "");
  return (prima + ultima).toUpperCase();
}

// Tinta unita (dal 1.16.1): colore scelto nel Profilo, variabile --mono-2
export function monogramma(nome, size = 32) {
  const testo = iniziali(nome);
  const fs = testo.length > 1 ? 12.5 : 15;
  return `<svg class="monogramma" width="${size}" height="${size}" viewBox="0 0 32 32" role="img" aria-label="${esc(nome || "Utente")}">
    <circle cx="16" cy="16" r="16" style="fill:var(--mono-2)"/>
    <text x="16" y="${testo.length > 1 ? 20.4 : 21.2}" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif"
      font-size="${fs}" font-weight="700" letter-spacing="-.2" fill="#fff">${esc(testo)}</text>
  </svg>`;
}

// Icone Octicons (MIT, GitHub) usate nell'app.
export const icons = {
  calendar: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M4.75 0a.75.75 0 0 1 .75.75V2h5V.75a.75.75 0 0 1 1.5 0V2h1.25c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 13.25 16H2.75A1.75 1.75 0 0 1 1 14.25V3.75C1 2.784 1.784 2 2.75 2H4V.75A.75.75 0 0 1 4.75 0ZM2.5 7.5v6.75c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25V7.5Zm10.75-4H2.75a.25.25 0 0 0-.25.25V6h11V3.75a.25.25 0 0 0-.25-.25Z"/></svg>',
  chevronLeft: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M9.78 12.78a.75.75 0 0 1-1.06 0L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042L6.06 8l3.72 3.72a.75.75 0 0 1 0 1.06Z"/></svg>',
  chevronRight: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z"/></svg>',
  download: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14Z"/><path d="M7.25 7.689V2a.75.75 0 0 1 1.5 0v5.689l1.97-1.969a.749.749 0 1 1 1.06 1.06l-3.25 3.25a.749.749 0 0 1-1.06 0L4.22 6.78a.749.749 0 1 1 1.06-1.06l1.97 1.969Z"/></svg>',
  clock: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Zm7-3.25v2.992l2.028.812a.75.75 0 0 1-.557 1.392l-2.5-1A.751.751 0 0 1 7 8.25v-3.5a.75.75 0 0 1 1.5 0Z"/></svg>',
  signOut: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 2.75C2 1.784 2.784 1 3.75 1h2.5a.75.75 0 0 1 0 1.5h-2.5a.25.25 0 0 0-.25.25v10.5c0 .138.112.25.25.25h2.5a.75.75 0 0 1 0 1.5h-2.5A1.75 1.75 0 0 1 2 13.25Zm10.44 4.5-1.97-1.97a.749.749 0 0 1 .326-1.275.749.749 0 0 1 .734.215l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734l1.97-1.97H6.75a.75.75 0 0 1 0-1.5Z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="40" height="40"><path d="M6 9V7.25C6 3.845 8.503 1 12 1s6 2.845 6 6.25V9h.5a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 19.5v-8A2.5 2.5 0 0 1 5.5 9Zm-1.5 2.5v8a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-13a1 1 0 0 0-1 1Zm3-4.25V9h9V7.25c0-2.67-1.922-4.75-4.5-4.75-2.578 0-4.5 2.08-4.5 4.75Z"/></svg>',
};
