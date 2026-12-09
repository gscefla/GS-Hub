// Avvio dell'app: login, menu dei moduli e routing (#/modulo).
// Per aggiungere un modulo: crea js/modules/<nome>.js che esporta un oggetto
// { id, title, icon, render(container, ctx) } e aggiungilo all'elenco MODULES.

import { createStore } from "./core/store.js";
import { h, esc, flash, icons } from "./core/ui.js";
import presenze from "./modules/presenze.js";

const MODULES = [presenze];

const app = document.getElementById("app");
const nav = document.getElementById("module-nav");
const userArea = document.getElementById("user-area");

let store;
let cleanup = null;

function renderNav(current) {
  nav.innerHTML = MODULES.map((m) => `
    <a class="UnderlineNav-item" href="#/${m.id}" ${m.id === current ? 'aria-current="page"' : ""}>
      ${m.icon || ""}<span>${esc(m.title)}</span>
    </a>`).join("");
}

function renderUser(user) {
  if (!user) { userArea.innerHTML = ""; return; }
  const avatar = user.photo
    ? `<img class="avatar" src="${esc(user.photo)}" alt="" referrerpolicy="no-referrer">`
    : "";
  userArea.innerHTML = `
    ${store.mode === "local" ? '<span class="Label Label--attention">Modalità locale</span>' : ""}
    ${avatar}
    ${store.mode === "firebase" ? `<button class="btn btn-sm" id="logout" title="Esci">${icons.signOut}<span>Esci</span></button>` : ""}`;
  userArea.querySelector("#logout")?.addEventListener("click", () => store.signOut());
}

function renderLogin() {
  nav.innerHTML = "";
  app.innerHTML = "";
  app.appendChild(h(`
    <div class="Box" style="max-width:420px;margin:48px auto">
      <div class="blankslate">
        <span class="text-muted">${icons.lock}</span>
        <h3>Accedi a GS Hub</h3>
        <p>Usa il tuo account Google per vedere e salvare i tuoi dati.</p>
        <button class="btn btn-primary" id="login">Accedi con Google</button>
      </div>
    </div>`));
  app.querySelector("#login").addEventListener("click", async () => {
    try { await store.signIn(); }
    catch (e) { flash("Accesso non riuscito: " + (e.code || e.message), "error", 6000); }
  });
}

async function route() {
  if (!store.user) return renderLogin();
  const id = (location.hash.match(/^#\/([^/?]+)/) || [])[1] || MODULES[0].id;
  const mod = MODULES.find((m) => m.id === id) || MODULES[0];
  renderNav(mod.id);
  if (typeof cleanup === "function") cleanup();
  app.innerHTML = "";
  try {
    cleanup = await mod.render(app, { store, user: store.user, params: new URLSearchParams(location.hash.split("?")[1] || "") });
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="flash flash-error flash-inline">Errore nel modulo “${esc(mod.title)}”: ${esc(e.message)}</div>`;
  }
}

async function start() {
  try {
    store = await createStore();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="flash flash-error flash-inline">Impossibile avviare Firebase: ${esc(e.message)}. Controlla js/firebase-config.js.</div>`;
    return;
  }
  store.onAuth((user) => { renderUser(user); route(); });
  window.addEventListener("hashchange", () => { if (store.user) route(); });
}

start();
