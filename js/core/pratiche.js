// Stato delle pratiche (rimborsi km e richieste): da inviare → inviata → approvata/rifiutata (→ pagata per i rimborsi).
// Lo stato si salva nella voce dello storico: { stato, statoData }.

import { esc, flash } from "./ui.js";
import { allineaFerie } from "./ferie-timesheet.js";

export const STATI = {
  rimborsi: [
    { id: "dainviare", label: "Da inviare", cls: "attention" },
    { id: "inviata", label: "Inviato", cls: "accent" },
    { id: "approvata", label: "Approvato", cls: "done" },
    { id: "pagata", label: "Pagato", cls: "success", finale: true },
    { id: "rifiutata", label: "Rifiutato", cls: "danger", finale: true },
  ],
  richieste: [
    { id: "dainviare", label: "Da inviare", cls: "attention" },
    { id: "inviata", label: "Inviata", cls: "accent" },
    { id: "approvata", label: "Approvata", cls: "success", finale: true },
    { id: "rifiutata", label: "Rifiutata", cls: "danger", finale: true },
  ],
};

export const stato = (tipo, s) => STATI[tipo].find((x) => x.id === s?.stato) || STATI[tipo][0];
export const inSospeso = (tipo, s) => !stato(tipo, s).finale;

const pad = (n) => String(n).padStart(2, "0");
const quando = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? "" : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };

/** "dal 06/11" (data dell'ultimo cambio di stato), vuoto per "Da inviare". */
export const quandoStato = (tipo, s) => (s.statoData && stato(tipo, s).id !== "dainviare" ? `dal ${quando(s.statoData)}` : "");

/** Menu a tendina colorato con lo stato della voce. */
export function htmlStato(tipo, s) {
  const st = stato(tipo, s);
  return `<span class="pr-riga">
    <select class="pr-stato pr-${st.cls}" data-id="${esc(s.id)}" aria-label="Stato della pratica">
      ${STATI[tipo].map((x) => `<option value="${x.id}" ${x.id === st.id ? "selected" : ""}>${x.label}</option>`).join("")}
    </select>${s.statoData && st.id !== "dainviare" ? `<span class="pr-quando">dal ${quando(s.statoData)}</span>` : ""}</span>`;
}

const MESI = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
const MESI_APERTI = 3; // nelle concluse, i mesi più recenti aperti; i più vecchi restano chiusi

/**
 * Storico accorciato: in alto solo le pratiche in corso (stato non finale); quelle concluse (pagate,
 * approvate, rifiutate) stanno sotto "Concluse (N)", chiuso, raggruppate per mese di creazione dal più recente.
 * riga(s) = html di una voce. aperti = Map chiave → aperto/chiuso, che conserva le scelte fra un ridisegno e l'altro
 * (chiavi: "concluse" e "AAAA-MM"). vuoto = testo quando non c'è niente nello storico.
 */
export function htmlStorico(tipo, storico, riga, aperti, { vuoto, nessunoInCorso }) {
  if (!storico.length) return `<div class="Box-body text-small text-muted">${vuoto}</div>`;
  const inCorso = storico.filter((s) => inSospeso(tipo, s));
  const concluse = storico.filter((s) => !inSospeso(tipo, s));
  const n = inCorso.length;
  let html = `<div class="Box-row pr-barra">
    <span class="text-small ${n ? "" : "text-muted"}">${n ? `<strong>${n}</strong> in corso` : "Niente in corso"}</span>
  </div>` + (n ? inCorso.map(riga).join("") : `<div class="Box-body text-small text-muted">${nessunoInCorso}</div>`);
  if (!concluse.length) return html;
  const mesi = new Map();
  for (const s of concluse) {
    const k = String(s.creato || s.statoData || "").slice(0, 7) || "—";
    if (!mesi.has(k)) mesi.set(k, []);
    mesi.get(k).push(s);
  }
  const chiavi = [...mesi.keys()].sort().reverse();
  const etichetta = (k) => /^\d{4}-\d{2}$/.test(k) ? `${MESI[+k.slice(5) - 1]} ${k.slice(0, 4)}` : "Senza data";
  const aperto = (k, base) => (aperti.has(k) ? aperti.get(k) : base) ? "open" : "";
  html += `<details class="pr-concluse" data-gruppo="concluse" ${aperto("concluse", false)}>
    <summary class="Box-row pr-concluse-titolo"><span class="pr-freccia" aria-hidden="true"></span>Concluse <span class="Counter">${concluse.length}</span></summary>
    ${chiavi.map((k, i) => `<details class="pr-mese" data-gruppo="${esc(k)}" ${aperto(k, i < MESI_APERTI)}>
      <summary class="Box-row pr-mese-titolo"><span class="pr-freccia" aria-hidden="true"></span>${etichetta(k)} <span class="text-muted">· ${mesi.get(k).length}</span></summary>
      ${mesi.get(k).map(riga).join("")}
    </details>`).join("")}
  </details>`;
  return html;
}

/** Ricorda quali gruppi dello storico sono aperti (il ridisegno dopo un cambio di stato li conserva). */
export function collegaGruppi(contenitore, aperti) {
  contenitore.addEventListener("toggle", (e) => {
    const d = e.target;
    if (d.matches?.("details[data-gruppo]")) aperti.set(d.dataset.gruppo, d.open);
  }, true);
}

/** Apre i gruppi che contengono la voce (arrivo dalla ricerca con ?vedi=id); true se ha cambiato qualcosa. */
export function apriGruppiDi(tipo, voce, aperti) {
  if (!voce || inSospeso(tipo, voce)) return false;
  aperti.set("concluse", true);
  aperti.set(String(voce.creato || voce.statoData || "").slice(0, 7) || "—", true);
  return true;
}

/**
 * Cambia lo stato di una pratica e lo salva (usato da storico, popup del dettaglio e Dashboard).
 * tipo = collezione ("rimborsi" | "richieste"). Ferie approvate → giorni segnati nel Timesheet (e tolti se lo
 * stato torna indietro). ridisegna() è chiamata subito, se il salvataggio fallisce e alla fine.
 * Restituisce lo stato di prima, o null se non è cambiato niente.
 */
export async function cambiaStato(store, tipo, voce, nuovo, ridisegna = () => {}) {
  if ((voce.stato || "dainviare") === nuovo) return null;
  const prima = { stato: voce.stato, statoData: voce.statoData };
  voce.stato = nuovo;
  voce.statoData = new Date().toISOString();
  ridisegna();
  try {
    await store.update(tipo, voce.id, { stato: voce.stato, statoData: voce.statoData });
  } catch (err) {
    console.error(err);
    Object.assign(voce, prima);
    ridisegna();
    flash("Non riesco a salvare lo stato: " + err.message, "error");
    return null;
  }
  if (tipo === "richieste") {
    try { const msg = await allineaFerie(store, tipo, voce, prima.stato); if (msg) flash(msg, "success"); }
    catch (err) { console.error(err); flash("Stato salvato, ma qualcosa non è andato: " + err.message, "error"); }
    ridisegna();
  }
  return prima;
}

/** Collega i menu dello stato di un elenco: salva subito la modifica e ridisegna. */
export function collegaStati(contenitore, { store, coll, storico, ridisegna }) {
  contenitore.addEventListener("change", (e) => {
    const sel = e.target.closest(".pr-stato");
    const voce = sel && storico.find((s) => s.id === sel.dataset.id);
    if (voce) cambiaStato(store, coll, voce, sel.value, ridisegna);
  });
}
