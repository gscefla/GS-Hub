// Modulo Profilo: dati personali e di lavoro dell'utente.

import { h, esc, flash, monogramma, icons, titoloPagina } from "../core/ui.js";
import { CAMPI_PROFILO, COLL_PROFILO, ID_PROFILO, nomeCompleto } from "../core/profilo.js";

const iconaPersona = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M10.561 8.073a6.005 6.005 0 0 1 3.432 5.142.75.75 0 1 1-1.498.07 4.5 4.5 0 0 0-8.99 0 .75.75 0 0 1-1.498-.07 6.004 6.004 0 0 1 3.431-5.142 3.999 3.999 0 1 1 5.123 0ZM10.5 5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z"/></svg>';

export default {
  id: "profilo",
  title: "Profilo",
  icon: iconaPersona,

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
          <p class="note">Il monogramma usa le iniziali di nome e cognome.</p>
        </aside>
        <section>
          <form id="form-profilo" class="profilo-form">
            ${CAMPI_PROFILO.map(campo).join("")}
            <div class="row" style="margin-top:8px">
              <button class="btn btn-primary" type="submit">Salva profilo</button>
              <span class="text-small text-muted" id="p-stato"></span>
            </div>
          </form>
          <div class="profilo-esci">
            <div><strong>Aspetto</strong><div class="text-small text-muted">Tema scuro o chiaro. Vale su questo dispositivo.</div></div>
            <select class="form-control" id="p-tema" style="width:auto">
              <option value="dark">Dark</option>
              <option value="light" ${localStorage.getItem("gs:tema") === "light" ? "selected" : ""}>Light</option>
            </select>
          </div>
          ${store.mode === "firebase" ? `<div class="profilo-esci">
            <div><strong>Esci da GS Hub</strong><div class="text-small text-muted">Connesso come ${esc(user.email || "")}</div></div>
            <button class="btn btn-danger" type="button" id="p-esci">${icons.signOut} Esci</button>
          </div>` : ""}
        </section>
      </div>`));

    root.querySelector("#p-esci")?.addEventListener("click", () => store.signOut());
    root.querySelector("#p-tema").addEventListener("change", (e) => {
      const light = e.target.value === "light";
      localStorage.setItem("gs:tema", light ? "light" : "dark");
      if (light) document.documentElement.dataset.tema = "light";
      else delete document.documentElement.dataset.tema;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = light ? "#f3f3f5" : "#0f1012"; });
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
      if (dati.oreGiornaliere !== "" && !(dati.oreGiornaliere > 0 && dati.oreGiornaliere <= 24)) {
        flash("Le ore standard devono essere un numero tra 0 e 24.", "error");
        return;
      }
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        await store.set(COLL_PROFILO, ID_PROFILO, dati);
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
