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

/** Barra sopra lo storico: conteggio in sospeso e filtro Tutte / In sospeso. */
export function htmlFiltro(tipo, storico, filtro) {
  const n = storico.filter((s) => inSospeso(tipo, s)).length;
  return `<div class="Box-row pr-barra">
    <span class="text-small ${n ? "" : "text-muted"}">${n ? `<strong>${n}</strong> in sospeso` : "Niente in sospeso"}</span>
    <span class="spacer"></span>
    <span class="BtnGroup">
      <button type="button" class="btn btn-sm pr-filtro ${filtro === "tutte" ? "is-selected" : ""}" data-filtro="tutte">Tutte</button>
      <button type="button" class="btn btn-sm pr-filtro ${filtro === "sospeso" ? "is-selected" : ""}" data-filtro="sospeso">In sospeso</button>
    </span>
  </div>`;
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
