// Modulo To-do: attività organizzate per commessa.
// Dati: users/{uid}/todo/{id} = { titolo, commessa, scadenza, fatto, creato, completato }

import { h, esc, flash, titoloPagina, icons, annullabile, nuovoId } from "../core/ui.js";
import { mostraTrovato } from "../core/ricerca.js";
import { parametri } from "../core/navigazione.js";
import { aggiornaBadgeTodo } from "../core/promemoria.js";
import { caricaCommesse, registraCommessa, caricaClienti, htmlCommessa, testoCommessa } from "../core/commesse.js";

const COLLEZIONE = "todo";
const SENZA = "Senza commessa";

const ic = {
  checklist: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 1.75v11.5c0 .138.112.25.25.25h3.17a.75.75 0 0 1 0 1.5H2.75A1.75 1.75 0 0 1 1 13.25V1.75C1 .784 1.784 0 2.75 0h8.5C12.216 0 13 .784 13 1.75v7.736a.75.75 0 0 1-1.5 0V1.75a.25.25 0 0 0-.25-.25h-8.5a.25.25 0 0 0-.25.25Zm13.274 9.537v-.001l-4.557 4.45a.75.75 0 0 1-1.055-.008l-1.943-1.95a.75.75 0 0 1 1.062-1.058l1.419 1.425 4.026-3.932a.75.75 0 1 1 1.048 1.074ZM4.75 4h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM4 7.75A.75.75 0 0 1 4.75 7h2a.75.75 0 0 1 0 1.5h-2A.75.75 0 0 1 4 7.75Z"/></svg>',
  open: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/><path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z"/></svg>',
  done: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm1.5 0a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Zm10.28-1.72-4.5 4.5a.75.75 0 0 1-1.06 0l-2-2a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018l1.47 1.47 3.97-3.97a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042Z"/></svg>',
  pencil: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.61Zm.176 4.823L9.75 4.81l-6.286 6.287a.253.253 0 0 0-.064.108l-.558 1.953 1.953-.558a.253.253 0 0 0 .108-.064Zm1.238-3.763a.25.25 0 0 0-.354 0L10.811 3.75l1.439 1.44 1.263-1.263a.25.25 0 0 0 0-.354Z"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/></svg>',
  briefcase: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.75 0h2.5C10.216 0 11 .784 11 1.75V3h3.25c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25v-8.5C0 3.784.784 3 1.75 3H5V1.75C5 .784 5.784 0 6.75 0ZM3.5 9.5a3.49 3.49 0 0 1-2-.627v4.377c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V8.873a3.49 3.49 0 0 1-2 .627Zm-1.75-5a.25.25 0 0 0-.25.25V6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V4.75a.25.25 0 0 0-.25-.25H1.75ZM9.5 3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25V3Z"/></svg>',
};

const oggiIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const fmtData = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "short" });

export default {
  id: "todo",
  title: "To-do",
  icon: ic.checklist,

  async render(root, { store, params }) {
    const clienti = await caricaClienti(store);
    const state = { todo: [], commesse: await caricaCommesse(store), filtro: params?.get("filtro") === "scadenza" ? "scadenza" : "aperte", cerca: "", modifica: null };
    state.todo = (await store.list(COLLEZIONE)).filter((t) => t.titolo);
    // arrivo dalla ricerca rapida (#/todo?vedi=id): apre la scheda giusta e mostra l'attività
    const vedi = params?.get("vedi") && state.todo.find((t) => t.id === params.get("vedi"));
    if (vedi) state.filtro = vedi.fatto ? "fatte" : "aperte";
    else if (params?.get("vedi")) flash("Questa attività non c'è più: forse è stata eliminata.", "warn", 4500);
    parametri({ filtro: null, vedi: null }); // usati: un ricaricamento non li ripete

    root.appendChild(h(`
      <div class="stack pagina-stretta">
        ${titoloPagina("To-do", ic.checklist)}
        <datalist id="elenco-commesse-todo"></datalist>
        <form class="Box todo-new" id="todo-form">
          <div class="Box-body todo-new-row">
            <input class="form-control" name="titolo" placeholder="Nuova attività…" autocomplete="off" required>
            <input class="form-control" name="commessa" data-commessa="elenco-commesse-todo" placeholder="Commessa" autocomplete="off">
            <label class="campo-data is-vuoto"><span class="campo-data-ph" aria-hidden="true">Scadenza</span><input class="form-control" name="scadenza" type="date" title="Scadenza (facoltativa)" aria-label="Scadenza"></label>
            <button class="btn btn-primary" type="submit">Aggiungi</button>
          </div>
        </form>
        <div class="row">
          <div class="todo-tabs" id="todo-tabs"></div>
          <span class="spacer"></span>
          <input class="form-control form-control-sm" id="todo-cerca" placeholder="Cerca attività o commessa" style="max-width:260px">
        </div>
        <div class="stack" id="todo-gruppi"></div>
      </div>`));
    const $ = (s) => root.querySelector(s);

    const renderCommesse = () => {
      $("#elenco-commesse-todo").innerHTML = state.commesse.map((c) => `<option value="${esc(c)}"></option>`).join("");
    };

    function render() {
      aggiornaBadgeTodo(state.todo);
      const aperte = state.todo.filter((t) => !t.fatto).length;
      const chiuse = state.todo.length - aperte;
      const conScad = state.todo.filter((t) => !t.fatto && t.scadenza).length;
      $("#todo-tabs").innerHTML = `
        <button class="todo-tab" data-filtro="aperte" aria-current="${state.filtro === "aperte"}">${ic.open} Aperte <span class="Counter">${aperte}</span></button>
        <button class="todo-tab" data-filtro="scadenza" aria-current="${state.filtro === "scadenza"}">${icons.calendar} Con scadenza <span class="Counter">${conScad}</span></button>
        <button class="todo-tab" data-filtro="fatte" aria-current="${state.filtro === "fatte"}">${ic.done} Completate <span class="Counter">${chiuse}</span></button>`;

      const q = state.cerca.toLowerCase();
      const visibili = state.todo
        // Aperte: non fatte · Con scadenza: non fatte con una data (passata, oggi o futura) · Completate: fatte
        .filter((t) => (state.filtro === "fatte" ? t.fatto : !t.fatto && (state.filtro !== "scadenza" || !!t.scadenza)))
        .filter((t) => !q || t.titolo.toLowerCase().includes(q) || testoCommessa(t.commessa || "", clienti).toLowerCase().includes(q));

      const gruppi = new Map();
      for (const t of visibili) {
        const k = (t.commessa || "").trim() || SENZA;
        if (!gruppi.has(k)) gruppi.set(k, []);
        gruppi.get(k).push(t);
      }
      const nomi = [...gruppi.keys()].sort((a, b) => (a === SENZA) - (b === SENZA) || a.localeCompare(b, "it"));
      const oggi = oggiIso();

      if (!nomi.length) {
        $("#todo-gruppi").innerHTML = `<div class="Box"><div class="blankslate">
          <span class="text-muted">${ic.checklist}</span>
          <h3>${{ aperte: "Nessuna attività aperta", scadenza: "Nessuna attività aperta con scadenza", fatte: "Nessuna attività completata" }[state.filtro]}</h3>
          <p>${{ aperte: "Aggiungi un'attività qui sopra e assegnala a una commessa.", scadenza: "Qui compaiono le attività aperte a cui hai dato una data, scadute comprese.", fatte: "Le attività spuntate compariranno qui." }[state.filtro]}</p>
        </div></div>`;
        return;
      }

      $("#todo-gruppi").innerHTML = nomi.map((nome) => {
        const lista = gruppi.get(nome).sort((a, b) =>
          (a.scadenza || "9999") .localeCompare(b.scadenza || "9999") || (a.creato || 0) - (b.creato || 0));
        return `<div class="Box">
          <div class="Box-header"><span class="Box-title">${ic.briefcase} ${nome === SENZA ? esc(nome) : htmlCommessa(nome, clienti)}</span><span class="Counter">${lista.length}</span></div>
          ${lista.map((t) => {
            const scaduta = !t.fatto && t.scadenza && t.scadenza < oggi;
            const oggiScade = !t.fatto && t.scadenza === oggi;
            const label = t.scadenza
              ? `<span class="Label todo-scad ${scaduta ? "Label--danger" : oggiScade ? "Label--attention" : "Label--secondary"}">${scaduta ? "Scaduta " : oggiScade ? "Oggi" : ""}${oggiScade ? "" : fmtData(t.scadenza)}</span>`
              : "";
            if (state.modifica === t.id) {
              return `<form class="todo-row todo-edit" data-id="${esc(t.id)}">
                <input class="form-control form-control-sm" name="titolo" value="${esc(t.titolo)}" aria-label="Titolo" required>
                <input class="form-control form-control-sm" name="commessa" data-commessa="elenco-commesse-todo" value="${esc(t.commessa || "")}" placeholder="Commessa" aria-label="Commessa" autocomplete="off">
                <input class="form-control form-control-sm" name="scadenza" type="date" value="${esc(t.scadenza || "")}" aria-label="Scadenza">
                <button class="btn btn-sm btn-primary" type="submit">Salva</button>
                <button class="btn btn-sm todo-annulla" type="button">Annulla</button>
              </form>`;
            }
            return `<div class="todo-row ${t.fatto ? "is-done" : ""}" data-id="${esc(t.id)}">
              <input type="checkbox" class="todo-check" ${t.fatto ? "checked" : ""} aria-label="Completata">
              <span class="todo-title" title="Doppio clic per modificare">${esc(t.titolo)}</span>
              ${label}
              <button class="btn btn-sm btn-invisible btn-icon todo-edit-btn" title="Modifica" aria-label="Modifica">${ic.pencil}</button>
              <button class="btn btn-sm btn-invisible btn-icon todo-del" title="Elimina" aria-label="Elimina">${ic.trash}</button>
            </div>`;
          }).join("")}
          ${state.filtro === "aperte" ? `<form class="todo-row todo-inline" data-commessa="${esc(nome === SENZA ? "" : nome)}">
            <span class="todo-plus" aria-hidden="true">+</span>
            <input class="todo-inline-input" name="titolo" placeholder="Aggiungi un'attività a ${esc(nome === SENZA ? nome : testoCommessa(nome, clienti))}…" autocomplete="off">
            <label class="todo-inline-scad" title="Scadenza (facoltativa)">${icons.calendar}<span class="todo-inline-scad-txt">Scadenza</span><input class="todo-inline-date" name="scadenza" type="date" aria-label="Scadenza (facoltativa)"></label>
            <button class="btn btn-sm btn-primary todo-inline-ok" type="submit">Aggiungi</button>
          </form>` : ""}
        </div>`;
      }).join("");
    }

    async function aggiungi({ titolo, commessa, scadenza }) {
      const t = { id: nuovoId(), titolo: titolo.trim(), commessa: (commessa || "").trim(), scadenza: scadenza || "", fatto: false, creato: Date.now() };
      if (!t.titolo) return false;
      try {
        const { id, ...dati } = t;
        await store.set(COLLEZIONE, id, dati);
        state.todo.push(t);
        if (t.commessa && !state.commesse.some((c) => c.toLowerCase() === t.commessa.toLowerCase())) {
          state.commesse.push(t.commessa);
          state.commesse.sort((a, b) => a.localeCompare(b, "it"));
          renderCommesse();
        }
        registraCommessa(store, t.commessa);
        state.filtro = "aperte";
        render();
        return true;
      } catch (err) {
        flash("Errore di salvataggio: " + (err.code || err.message), "error", 6000);
        return false;
      }
    }

    // Segnaposto "Scadenza" per il campo data vuoto (iOS non ne mostra uno)
    const campoScad = $("#todo-form [name=scadenza]");
    const segnaDataVuota = () => campoScad.closest(".campo-data").classList.toggle("is-vuoto", !campoScad.value);
    campoScad.addEventListener("input", segnaDataVuota);
    campoScad.addEventListener("change", segnaDataVuota);

    $("#todo-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      if (await aggiungi({ titolo: f.titolo.value, commessa: f.commessa.value, scadenza: f.scadenza.value })) {
        f.titolo.value = ""; f.scadenza.value = ""; segnaDataVuota();
        f.titolo.focus();
      }
    });

    // Riga "+ Aggiungi" dentro ogni gruppo: Invio (o il bottone Aggiungi) salva nella commessa del gruppo.
    // La scadenza si sceglie dall'icona calendario (su telefono sempre visibile).
    async function aggiungiInline(f) {
      if (!f.titolo.value.trim()) { f.titolo.focus(); return; }
      const commessa = f.dataset.commessa;
      if (await aggiungi({ titolo: f.titolo.value, commessa, scadenza: f.scadenza.value })) {
        // rimetti il cursore nella riga vuota dello stesso gruppo
        const nuovo = [...root.querySelectorAll(".todo-inline")].find((x) => x.dataset.commessa === commessa);
        nuovo?.querySelector(".todo-inline-input").focus();
      }
    }
    root.addEventListener("submit", (e) => {
      const f = e.target.closest(".todo-inline");
      if (!f) return;
      e.preventDefault();
      aggiungiInline(f);
    });
    root.addEventListener("keydown", (e) => {
      const f = e.target.closest(".todo-inline");
      if (!f || e.key !== "Enter") return;
      e.preventDefault();
      aggiungiInline(f);
    });
    const aggiornaInline = (f) => {
      const d = f.scadenza.value;
      f.classList.toggle("ha-testo", !!f.titolo.value.trim());
      f.classList.toggle("ha-data", !!d);
      f.querySelector(".todo-inline-scad-txt").textContent = d ? fmtData(d) : "Scadenza";
    };
    root.addEventListener("input", (e) => { const f = e.target.closest(".todo-inline"); if (f) aggiornaInline(f); });
    root.addEventListener("change", (e) => { const f = e.target.closest(".todo-inline"); if (f) aggiornaInline(f); });

    function apriModifica(id, campo = "titolo") {
      state.modifica = id;
      render();
      const f = root.querySelector(`.todo-edit[data-id="${CSS.escape(id)}"]`);
      f?.elements[campo]?.focus();
      if (campo === "titolo") f?.elements.titolo.select();
    }

    async function salvaModifica(f) {
      const t = state.todo.find((x) => x.id === f.dataset.id);
      if (!t) return;
      const titolo = f.elements.titolo.value.trim();
      if (!titolo) { flash("Il titolo non può essere vuoto.", "error"); return; }
      const nuovo = { ...t, titolo, commessa: f.elements.commessa.value.trim(), scadenza: f.elements.scadenza.value || "" };
      try {
        const { id, ...dati } = nuovo;
        await store.set(COLLEZIONE, id, dati);
        Object.assign(t, nuovo);
        if (t.commessa && !state.commesse.some((c) => c.toLowerCase() === t.commessa.toLowerCase())) {
          state.commesse.push(t.commessa);
          state.commesse.sort((a, b) => a.localeCompare(b, "it"));
          renderCommesse();
        }
        registraCommessa(store, t.commessa);
        state.modifica = null;
        render();
      } catch (err) {
        flash("Errore di salvataggio: " + (err.code || err.message), "error", 6000);
      }
    }

    root.addEventListener("submit", (e) => {
      const f = e.target.closest(".todo-edit");
      if (!f) return;
      e.preventDefault();
      salvaModifica(f);
    });
    root.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && e.target.closest(".todo-edit")) { state.modifica = null; render(); }
    });
    root.addEventListener("dblclick", (e) => {
      const r = e.target.closest(".todo-row:not(.todo-edit):not(.todo-inline)");
      if (r && e.target.closest(".todo-title")) apriModifica(r.dataset.id);
    });

    root.addEventListener("click", async (e) => {
      const di = e.target.closest(".todo-inline-date");
      if (di) { try { di.showPicker(); } catch { /* iOS apre da solo il selettore */ } return; }
      if (e.target.closest(".todo-annulla")) { state.modifica = null; render(); return; }
      const ed = e.target.closest(".todo-edit-btn");
      if (ed) { apriModifica(ed.closest(".todo-row").dataset.id); return; }
      const sc = e.target.closest(".todo-scad");
      if (sc) { apriModifica(sc.closest(".todo-row").dataset.id, "scadenza"); return; }
      const tab = e.target.closest("[data-filtro]");
      if (tab) { state.filtro = tab.dataset.filtro; render(); return; }
      const del = e.target.closest(".todo-del");
      if (del) {
        const id = del.closest(".todo-row").dataset.id;
        const t = state.todo.find((x) => x.id === id);
        try {
          await store.remove(COLLEZIONE, id);
          state.todo = state.todo.filter((x) => x.id !== id);
          render();
          annullabile(`Attività eliminata: ${t?.titolo || ""}`, async () => {
            const { id: _, ...dati } = t;
            await store.set(COLLEZIONE, id, dati);
            state.todo.push(t); render();
          });
        } catch (err) { flash("Errore: " + (err.code || err.message), "error"); }
      }
    });

    root.addEventListener("change", async (e) => {
      if (!e.target.classList.contains("todo-check")) return;
      const id = e.target.closest(".todo-row").dataset.id;
      const t = state.todo.find((x) => x.id === id);
      if (!t) return;
      t.fatto = e.target.checked;
      t.completato = t.fatto ? Date.now() : null;
      try {
        const { id: _, ...dati } = t;
        await store.set(COLLEZIONE, id, dati);
        e.target.closest(".todo-row").classList.toggle("is-done", t.fatto);
        setTimeout(render, 350); // lascia vedere la spunta prima di spostarla
        if (t.fatto) annullabile(`Completata: ${t.titolo}`, async () => {
          t.fatto = false; t.completato = null;
          const { id: _, ...d } = t;
          await store.set(COLLEZIONE, id, d); render();
        });
      } catch (err) {
        flash("Errore: " + (err.code || err.message), "error");
        t.fatto = !t.fatto; render();
      }
    });

    $("#todo-cerca").addEventListener("input", (e) => { state.cerca = e.target.value; render(); });

    renderCommesse();
    render();
    if (vedi) mostraTrovato(root.querySelector(`.todo-row[data-id="${CSS.escape(vedi.id)}"]`));
  },
};
