// Avvio dell'app: login, menu dei moduli e routing (#/modulo).
// Per aggiungere un modulo: crea js/modules/<nome>.js che esporta un oggetto
// { id, title, icon, render(container, ctx) } e aggiungilo all'elenco MODULES.

import { createStore } from "./core/store.js";
import { h, esc, flash, icons, monogramma } from "./core/ui.js";
import dashboard from "./modules/dashboard.js";
import presenze from "./modules/presenze.js";
import profiloMod from "./modules/profilo.js";
import impostazioniMod from "./modules/impostazioni.js";
import todo from "./modules/todo.js";
import commesse from "./modules/commesse.js";
import richieste from "./modules/richieste.js";
import { caricaProfilo, nomeCompleto, applicaColoreMonogramma } from "./core/profilo.js";
import { aggiornaBadgeTodo } from "./core/promemoria.js";
import { htmlStatoSync, attivaStatoSync } from "./core/stato-sync.js";
import { VERSIONE } from "./version.js";
import { attivaSuggerimentiCommesse } from "./core/suggerimenti-commesse.js";
import { attivaRicerca } from "./core/ricerca.js";
import { attivaNavigazione, registraPopup, inizioPagina } from "./core/navigazione.js";
import { controllaBackup } from "./core/backup.js";
import { RIPRISTINATO } from "./core/backup-dialogo.js";

// prima di tutto: Indietro chiude i popup e ogni pagina nuova parte dall'alto (core/navigazione.js)
attivaNavigazione();

const versioneEl = document.getElementById("versione");
versioneEl.textContent = `v${VERSIONE}`;

// Il Profilo non sta nel menu (nelMenu: false): si apre dai monogrammi
const MODULES = [dashboard, presenze, todo, commesse, richieste, impostazioniMod, profiloMod];

const app = document.getElementById("app");
const nav = document.getElementById("module-nav");
const userArea = document.getElementById("user-area");

let store;
let cleanup = null;
let profilo = null;

function renderNav(current) {
  nav.innerHTML = MODULES.filter((m) => m.nelMenu !== false).map((m) => `
    <a class="UnderlineNav-item" href="#/${m.id}" ${m.id === current ? 'aria-current="page"' : ""}>
      ${m.icon || ""}<span>${esc(m.title)}</span>
    </a>`).join("");
  aggiornaBadgeTodo(); // rimette il numero delle scadenze accanto a "To-do"
}

function renderUser(user) {
  document.querySelector(".AppHeader-cerca")?.toggleAttribute("hidden", !user);
  if (!user) { userArea.innerHTML = ""; return; }
  attivaRicerca(store, MODULES, () => profilo);
  applicaColoreMonogramma(profilo?.colore);
  attivaStatoSync(store);
  const nome = nomeCompleto(profilo, user);
  const avatar = `<a class="avatar" href="#/profilo" title="Profilo di ${esc(nome)}">${monogramma(nome, 30)}</a>`;
  userArea.innerHTML = `
    ${store.mode === "local" ? '<span class="Label Label--attention">Modalità locale</span>' : ""}
    ${htmlStatoSync()}
    ${avatar}`;
}

// Chiamata dal modulo Profilo dopo il salvataggio
function aggiornaProfilo(nuovo) {
  profilo = nuovo;
  renderUser(store.user);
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

// stessaPagina: ridisegna la pagina attuale lasciando lo scorrimento dov'è (es. dopo una modifica da un popup)
async function route({ stessaPagina = false } = {}) {
  if (!store.user) return renderLogin();
  const y = scrollY;
  const ripristina = stessaPagina ? () => window.scrollTo(0, y) : inizioPagina();
  // Rimborso km è una scheda della pagina Richieste: i vecchi indirizzi #/rimborsi… restano validi
  if (/^#\/rimborsi(?=[/?]|$)/.test(location.hash)) history.replaceState(history.state, "", location.hash.replace(/^#\/rimborsi\/?/, "#/richieste/km"));
  // Chiusura del mese e backup sono passati dal Profilo alle Impostazioni (1.38.0): i vecchi indirizzi restano validi
  if (/^#\/profilo\?(.*&)?sezione=/.test(location.hash)) history.replaceState(history.state, "", location.hash.replace(/^#\/profilo/, "#/impostazioni"));
  const id = (location.hash.match(/^#\/([^/?]+)/) || [])[1] || MODULES[0].id;
  const mod = MODULES.find((m) => m.id === id) || MODULES[0];
  renderNav(mod.id);
  if (typeof cleanup === "function") cleanup();
  app.innerHTML = "";
  try {
    // Ogni apertura di un modulo usa un contenitore nuovo: così gli eventi
    // registrati dalla visita precedente spariscono con il vecchio contenitore.
    const contenitore = document.createElement("div");
    app.appendChild(contenitore);
    cleanup = await mod.render(contenitore, { store, user: store.user, profilo, aggiornaProfilo, params: new URLSearchParams(location.hash.split("?")[1] || "") });
    ripristina();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="flash flash-error flash-inline">Errore nel modulo “${esc(mod.title)}”: ${esc(e.message)}</div>`;
  }
}

// Menu su smartphone: si apre toccando il logo (su desktop il logo porta alla Dashboard)
const logo = document.querySelector(".AppHeader-logo");
const TELEFONO = matchMedia("(max-width: 700px)");
let menuFatto = null; // il menu aperto è un popup: Indietro lo chiude (core/navigazione.js)
function apriMenu(aperto) {
  nav.classList.toggle("is-open", aperto);
  logo.setAttribute("aria-expanded", String(aperto));
  if (aperto && !menuFatto) menuFatto = registraPopup(() => apriMenu(false));
  else if (!aperto && menuFatto) { const f = menuFatto; menuFatto = null; f(); }
}
logo.addEventListener("click", (e) => {
  if (!TELEFONO.matches) return;
  e.preventDefault();
  apriMenu(!nav.classList.contains("is-open"));
});
nav.addEventListener("click", (e) => { if (e.target.closest("a")) apriMenu(false); });
document.addEventListener("click", (e) => {
  if (nav.classList.contains("is-open") && !e.target.closest("#module-nav, .AppHeader-logo")) apriMenu(false);
});
TELEFONO.addEventListener("change", () => apriMenu(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("is-open")) apriMenu(false); });

async function start() {
  try {
    store = await createStore();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="flash flash-error flash-inline">Impossibile avviare Firebase: ${esc(e.message)}. Controlla js/firebase-config.js.</div>`;
    return;
  }
  store.onAuth(async (user) => {
    profilo = user ? await caricaProfilo(store, user) : null;
    if (user) attivaSuggerimentiCommesse(store);
    if (user) store.list("todo").then(aggiornaBadgeTodo).catch(() => {});
    renderUser(user);
    route();
    // backup automatico su Drive, se è ora: dopo l'avvio, per non rallentare la prima pagina (core/backup.js)
    if (user) setTimeout(() => controllaBackup(store, profilo), 4000);
    const rip = sessionStorage.getItem(RIPRISTINATO);
    if (user && rip) {
      sessionStorage.removeItem(RIPRISTINATO);
      try { const r = JSON.parse(rip); flash(`Backup del ${new Date(r.creato).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })} ripristinato.`, "success", 6000); } catch {}
    }
  });
  window.addEventListener("hashchange", () => { if (store.user) route(); });
  // una pratica cambiata da un popup aperto sopra un'altra pagina (es. dalla ricerca): la pagina sotto si aggiorna
  window.addEventListener("gs:ridisegna", () => { if (store.user) route({ stessaPagina: true }); });
}

start();

// Modalità offline: il service worker salva i file dell'app sul dispositivo (sw.js)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service worker non registrato", e));
}
