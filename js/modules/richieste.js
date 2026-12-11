// Pagina "Richieste": riunisce Rimborso km e Ferie e Permessi in due schede.
// Indirizzi: #/richieste/km e #/richieste/ferie (con ?r=, ?vedi= come prima). #/richieste da solo apre
// l'ultima scheda usata. I vecchi indirizzi #/rimborsi… portano alla scheda Rimborso km (vedi app.js).

import { h, esc, titoloPagina } from "../core/ui.js";
import { inSospeso } from "../core/pratiche.js";
import rimborsi from "./rimborsi.js";
import ferie from "./ferie.js";

const ICONA = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M.989 8 .064 2.68a1.342 1.342 0 0 1 1.85-1.462l13.402 5.744a1.13 1.13 0 0 1 0 2.076L1.913 14.782a1.343 1.343 0 0 1-1.85-1.463L.99 8Zm.603-5.288L2.38 7.25h4.87a.75.75 0 0 1 0 1.5H2.38l-.788 4.538L13.929 8Z"/></svg>'; // l'aeroplanino che aveva la vecchia pagina Richieste

/** Schede della pagina: chiave nell'indirizzo, modulo, collezione delle pratiche. */
export const SCHEDE = [
  { chiave: "km", mod: rimborsi, coll: "rimborsi" },
  { chiave: "ferie", mod: ferie, coll: "richieste" },
];
const MEMO = "gs:richieste-scheda";

/** Scheda richiesta dall'indirizzo; i vecchi link #/richieste?r=/?vedi= erano delle ferie. */
function schedaDa(hash, params) {
  const k = (hash.match(/^#\/richieste\/([^/?]+)/) || [])[1];
  if (SCHEDE.some((s) => s.chiave === k)) return k;
  if (params.get("r") || params.get("vedi")) return "ferie";
  const salvata = localStorage.getItem(MEMO);
  return SCHEDE.some((s) => s.chiave === salvata) ? salvata : SCHEDE[0].chiave;
}

export default {
  id: "richieste",
  title: "Richieste",
  icon: ICONA,
  // per la ricerca Ctrl+K: le schede compaiono anche come pagine
  sottopagine: SCHEDE.map((s) => ({ titolo: s.mod.title, href: `#/richieste/${s.chiave}`, icona: s.mod.icon })),

  async render(root, ctx) {
    const attiva = schedaDa(location.hash, ctx.params);
    if (!/^#\/richieste\/[^/?]+/.test(location.hash)) {
      const q = location.hash.split("?")[1];
      history.replaceState(history.state, "", `#/richieste/${attiva}${q ? `?${q}` : ""}`);
    }

    root.appendChild(h(titoloPagina("Richieste", ICONA)));
    const tabs = h(`
      <nav class="Schede" aria-label="Tipo di richiesta">
        ${SCHEDE.map((s) => `
          <a class="Schede-item" href="#/richieste/${s.chiave}" data-scheda="${s.chiave}" ${s.chiave === attiva ? 'aria-current="page"' : ""}>
            ${s.mod.icon}<span>${esc(s.mod.title)}</span><span class="Counter" hidden></span>
          </a>`).join("")}
      </nav>`);
    root.appendChild(tabs);
    // si ricorda solo la scheda scelta toccandola, non quella aperta da un link (ricerca, Dashboard)
    tabs.addEventListener("click", (e) => { const a = e.target.closest("[data-scheda]"); if (a) localStorage.setItem(MEMO, a.dataset.scheda); });

    // numero delle pratiche in sospeso accanto a ogni scheda (letture in memoria condivisa dello store)
    Promise.all(SCHEDE.map((s) => ctx.store.list(s.coll).catch(() => []))).then((elenchi) => {
      SCHEDE.forEach((s, i) => {
        const n = elenchi[i].filter((v) => inSospeso(s.coll, v)).length;
        const c = tabs.querySelector(`[data-scheda="${s.chiave}"] .Counter`);
        if (c && n) { c.textContent = n; c.hidden = false; c.title = `${n} in sospeso`; }
      });
    });

    const corpo = document.createElement("div");
    root.appendChild(corpo);
    const scheda = SCHEDE.find((s) => s.chiave === attiva);
    const fine = await scheda.mod.render(corpo, ctx);
    // "Svuota campi" della scheda accanto al titolo della pagina: il riquadro del modulo non ha più l'intestazione
    // (il nome è già sulla scheda selezionata). Il pulsante si sposta con il suo evento.
    const svuota = corpo.querySelector(".rk-svuota");
    if (svuota) root.querySelector(".PageHead").appendChild(svuota);
    return fine;
  },
};
