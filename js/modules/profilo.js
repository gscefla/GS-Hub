// Modulo Profilo: dati personali e di lavoro dell'utente, colore del monogramma, uscita.
// Si apre dai monogrammi (in alto a destra e in Dashboard); le impostazioni sono in modules/impostazioni.js.

import { cancellaBozzeUtente } from "../core/bozze.js";
import { h, esc, flash, monogramma, icons, titoloPagina } from "../core/ui.js";
import { CAMPI_PROFILO, COLL_PROFILO, ID_PROFILO, nomeCompleto, COLORI_MONOGRAMMA, coloreMonogramma } from "../core/profilo.js";

const iconaPersona = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M10.561 8.073a6.005 6.005 0 0 1 3.432 5.142.75.75 0 1 1-1.498.07 4.5 4.5 0 0 0-8.99 0 .75.75 0 0 1-1.498-.07 6.004 6.004 0 0 1 3.431-5.142 3.999 3.999 0 1 1 5.123 0ZM10.5 5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z"/></svg>';

export default {
  id: "profilo",
  title: "Profilo",
  icon: iconaPersona,
  nelMenu: false, // non sta nel menu: si apre dai monogrammi (app.js)

  async render(root, { store, user, profilo, aggiornaProfilo }) {
    const campo = (c) => {
      if (c.sezione) return `<h3 class="form-section">${esc(c.sezione)}</h3>`;
      const v = profilo[c.id] ?? "";
      return `<div class="form-group">
        <label for="p-${c.id}">${esc(c.label)}</label>
        <input class="form-control" id="p-${c.id}" name="${c.id}" type="${c.type || "text"}"
          ${c.step ? `step="${c.step}"` : ""} ${c.min ? `min="${c.min}"` : ""} ${c.max ? `max="${c.max}"` : ""}
          ${c.upper ? 'style="text-transform:uppercase"' : ""} value="${esc(v)}" autocomplete="off">
        ${c.nota ? `<span class="note">${esc(c.nota)}</span>` : ""}
      </div>`;
    };

    root.appendChild(h(titoloPagina("Profilo", iconaPersona)));
    root.appendChild(h(`
      <div class="layout">
        <aside class="stack">
          <div class="profile">
            <span class="avatar-lg" id="p-anteprima">${monogramma(nomeCompleto(profilo, user), 64)}</span>
            <div style="min-width:0">
              <div class="profile-name" id="p-nome-completo">${esc(nomeCompleto(profilo, user))}</div>
              <div class="profile-sub">${esc(profilo.ruolo || profilo.email || "")}</div>
            </div>
          </div>
          <div class="mono-colori-box">
            <div class="mono-colori-tit">Colore <span class="text-muted" id="p-colore-nome">${esc(coloreMonogramma(profilo.colore).nome)}</span></div>
            <div class="mono-colori" role="radiogroup" aria-label="Colore del monogramma">
              ${COLORI_MONOGRAMMA.map((c) => `<button type="button" class="mono-colore" role="radio" data-colore="${c.id}" title="${esc(c.nome)}" aria-label="${esc(c.nome)}"
                aria-checked="${coloreMonogramma(profilo.colore).id === c.id}" style="background:${c.c2}"></button>`).join("")}
            </div>
          </div>
        </aside>
        <section class="stack">
          <form id="form-profilo" class="riquadro profilo-form">
            ${CAMPI_PROFILO.map(campo).join("")}
            <div class="row profilo-salva">
              <button class="btn btn-primary" type="submit">Salva profilo</button>
              <span class="text-small text-muted" id="p-stato"></span>
            </div>
          </form>
          ${store.mode === "firebase" ? `<div class="riquadro profilo-esci">
            <div><strong>Esci da GS Hub</strong><div class="text-small text-muted">Connesso come ${esc(user.email || "")}</div></div>
            <button class="btn btn-danger" type="button" id="p-esci">${icons.signOut} Esci</button>
          </div>` : ""}
        </section>
      </div>`));

    // Uscendo, la copia dei dati e le modifiche non ancora inviate si tolgono da questo dispositivo
    root.querySelector("#p-esci")?.addEventListener("click", () => {
      const n = store.statoSync?.().attesa || 0;
      if (n && !confirm(`Ci ${n === 1 ? "è 1 modifica" : `sono ${n} modifiche`} non ancora ${n === 1 ? "inviata" : "inviate"} al database: uscendo ${n === 1 ? "andrà persa" : "andranno perse"}.\n\nPer non perderle, annulla e aspetta di vedere "Sincronizzato". Vuoi uscire comunque?`)) return;
      cancellaBozzeUtente(store.user?.uid).finally(() => store.signOut()); // anche i moduli lasciati a metà (core/bozze.js)
    });
    const form = root.querySelector("#form-profilo");
    const leggi = () => {
      const dati = {};
      for (const c of CAMPI_PROFILO) {
        if (!c.id) continue;
        let v = form.elements[c.id].value.trim();
        if (c.upper) v = v.toUpperCase();
        dati[c.id] = c.type === "number" ? (v === "" ? "" : Number(v.replace(",", "."))) : v;
      }
      return dati;
    };

    // Colore del monogramma: si applica subito e si salva da solo (update, non tocca gli altri campi)
    root.querySelector(".mono-colori").addEventListener("click", async (e) => {
      const b = e.target.closest(".mono-colore");
      if (!b) return;
      const colore = b.dataset.colore;
      root.querySelectorAll(".mono-colore").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      root.querySelector("#p-colore-nome").textContent = coloreMonogramma(colore).nome;
      profilo = { ...profilo, colore };
      aggiornaProfilo(profilo);
      try { await store.update(COLL_PROFILO, ID_PROFILO, { colore }); }
      catch (err) { console.error(err); flash("Colore non salvato: " + (err.code || err.message), "error", 6000); }
    });

    // Anteprima del monogramma mentre si scrive
    form.addEventListener("input", (e) => {
      if (e.target.name !== "nome" && e.target.name !== "cognome") return;
      const n = nomeCompleto(leggi(), user);
      root.querySelector("#p-anteprima").innerHTML = monogramma(n, 64);
      root.querySelector("#p-nome-completo").textContent = n;
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const dati = leggi();
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        // update, non set: colore, orario e impostazioni (Impostazioni) stanno nello stesso documento e restano com'erano
        await store.update(COLL_PROFILO, ID_PROFILO, dati);
        aggiornaProfilo({ ...profilo, ...dati });
        flash("Profilo salvato.", "success");
      } catch (err) {
        console.error(err);
        flash("Errore di salvataggio: " + (err.code || err.message), "error", 6000);
      } finally {
        btn.disabled = false;
      }
    });

  },
};
