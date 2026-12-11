// Pagina "Richieste": riunisce Rimborso km e Ferie e Permessi in due schede.
// Indirizzi: #/richieste/km e #/richieste/ferie (con ?r=, ?vedi= come prima). #/richieste da solo apre
// l'ultima scheda usata. I vecchi indirizzi #/rimborsi… portano alla scheda Rimborso km (vedi app.js).

import { h, esc, titoloPagina } from "../core/ui.js";
import { inSospeso } from "../core/pratiche.js";
import rimborsi from "./rimborsi.js";
import ferie from "./ferie.js";

const ICONA = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.8 2.06A1.75 1.75 0 0 1 4.41 1h7.18c.7 0 1.333.417 1.61 1.06l2.74 6.395c.04.093.06.194.06.295v4.5A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25v-4.5c0-.101.02-.202.06-.295Zm1.61.44a.25.25 0 0 0-.23.152L1.887 8H4.75a.75.75 0 0 1 .6.3L6.625 10h2.75l1.275-1.7a.75.75 0 0 1 .6-.3h2.863L11.82 2.652a.25.25 0 0 0-.23-.152Zm10.09 7h-2.875l-1.275 1.7a.75.75 0 0 1-.6.3h-3.5a.75.75 0 0 1-.6-.3L4.375 9.5H1.5v3.75c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25Z"/></svg>';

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
    localStorage.setItem(MEMO, attiva);
    if (!/^#\/richieste\/[^/?]+/.test(location.hash)) {
      const q = location.hash.split("?")[1];
      history.replaceState(null, "", `#/richieste/${attiva}${q ? `?${q}` : ""}`);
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
    return scheda.mod.render(corpo, ctx);
  },
};
