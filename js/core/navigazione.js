// Navigazione: popup legati al tasto Indietro, scorrimento delle pagine e ritorni "puliti" nella cronologia.
//
// Popup (dettaglio pratica, ricerca, menu del telefono): all'apertura si aggiunge un passo nella cronologia con lo
// stesso indirizzo, così Indietro (tasto del browser, gesto del telefono) chiude il popup e lascia la pagina com'è.
// Chiudendolo con la X, Esc o il clic fuori, quel passo si toglie. Un link cliccato con un popup aperto
// chiude prima i popup e poi apre la pagina, così nella cronologia non restano passi vuoti.
//
// Scorrimento: una pagina nuova parte dall'alto; con Indietro e Avanti si torna al punto in cui eri.

const pila = [];          // popup aperti, dal più vecchio al più recente: { chiudi }
const inAttesa = [];      // chi aspetta la fine di chiudiPopup()
let mie = 0;              // passi indietro fatti dall'app per togliere i popup (non sono "Indietro" dell'utente)
let daCronologia = false; // l'ultimo cambio di indirizzo viene da Indietro / Avanti
let precedente = "";      // indirizzo (hash) da cui si è arrivati con l'ultimo link
let sostituzione = null;  // vedi indietroA()
const scorrimenti = new Map(); // chiave del passo di cronologia → scrollY
let prossimaChiave = Date.now();

if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const statoCon = (extra) => ({ ...(history.state || {}), ...extra });
const livello = () => history.state?.gsPopup || 0;

/**
 * Registra un popup appena aperto. chiudi() lo deve chiudere senza altro (lo chiama Indietro).
 * Restituisce fatto(): va chiamata quando il popup si chiude da solo (X, Esc, clic fuori), per togliere il passo.
 */
export function registraPopup(chiudi) {
  const voce = { chiudi };
  pila.push(voce);
  history.pushState(statoCon({ gsPopup: pila.length }), "", location.href);
  return function fatto() {
    const i = pila.indexOf(voce);
    if (i < 0) return; // già tolto (Indietro o chiudiPopup)
    const sopra = pila.splice(i);
    sopra.slice(1).reverse().forEach((v) => v.chiudi());
    mie++;
    history.go(-sopra.length);
  };
}

/** Chiude tutti i popup e toglie i loro passi; la promessa si risolve quando la cronologia è a posto. */
export function chiudiPopup() {
  if (!pila.length) return Promise.resolve();
  const n = pila.length;
  pila.splice(0).reverse().forEach((v) => v.chiudi());
  return new Promise((ok) => { inAttesa.push(ok); mie++; history.go(-n); });
}

/** Ci sono popup aperti? */
export const popupAperti = () => pila.length > 0;

/** Apre una pagina dell'app (stesso indirizzo = la ridisegna), dopo aver chiuso i popup. */
export async function vaiA(href) {
  await chiudiPopup();
  if (location.hash === href) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = href;
}

/**
 * Torna alla pagina da cui sei venuto se era `atteso` (Indietro, senza passi doppi), altrimenti sostituisce
 * il passo attuale. `finale` è l'indirizzo da mostrare alla fine (es. la commessa con il nome nuovo).
 * Usato dopo Salva / Elimina / Annulla nel modulo delle commesse.
 */
export function indietroA(atteso, finale = atteso) {
  if (precedente === atteso && !pila.length) {
    if (finale !== atteso) sostituzione = finale;
    history.back();
  } else {
    history.replaceState(null, "", finale);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
}

/** Chiave del passo di cronologia attuale (per ricordare lo scorrimento). */
function chiave() {
  if (history.state?.gsK == null) history.replaceState(statoCon({ gsK: ++prossimaChiave }), "");
  return history.state.gsK;
}

/**
 * Da chiamare a ogni cambio di pagina, prima di disegnarla: restituisce ripristina(), da chiamare dopo.
 * Pagina nuova → in cima; Indietro/Avanti → torna allo scorrimento che aveva.
 */
export function inizioPagina() {
  const indietro = daCronologia;
  daCronologia = false;
  if (sostituzione) { history.replaceState(null, "", sostituzione); sostituzione = null; }
  const k = chiave();
  const y = indietro ? scorrimenti.get(k) || 0 : 0;
  window.scrollTo(0, 0);
  return function ripristina() {
    if (!y) return;
    window.scrollTo(0, y);
    // alcune pagine finiscono di disegnarsi dopo (dati letti in background): si riprova per un attimo
    let tentativi = 0;
    const riprova = () => { if (Math.abs(scrollY - y) > 2 && tentativi++ < 10) { window.scrollTo(0, y); setTimeout(riprova, 60); } };
    setTimeout(riprova, 60);
  };
}

/** Indirizzo (hash) da cui si è arrivati con l'ultimo link. */
export const paginaPrecedente = () => precedente;

let attiva = false;
export function attivaNavigazione() {
  if (attiva) return;
  attiva = true;
  // Indietro / Avanti: chiude i popup che stavano sopra al passo di arrivo
  window.addEventListener("popstate", () => {
    const chiusi = pila.length > livello();
    while (pila.length > livello()) pila.pop().chiudi();
    if (mie > 0) { mie--; inAttesa.splice(0).forEach((ok) => ok()); }
    // popstate arriva anche con un link #/… normale: è Indietro/Avanti solo se il passo era già stato visitato
    // (ha la sua chiave). Indietro che chiude un popup, o Avanti su un passo di popup già chiuso, non cambia pagina.
    else daCronologia = !chiusi && !history.state?.gsPopup && history.state?.gsK != null;
  });
  window.addEventListener("hashchange", (e) => {
    // un cambio di indirizzo con popup ancora aperti (link fatto dal codice): si chiudono subito
    if (pila.length) pila.splice(0).reverse().forEach((v) => v.chiudi());
    if (!daCronologia && e.oldURL) precedente = new URL(e.oldURL).hash; // (gli eventi creati dal codice non hanno oldURL)
  });
  // lo scorrimento di ogni passo, per Indietro / Avanti
  let t;
  window.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(() => { if (!pila.length) scorrimenti.set(chiave(), scrollY); }, 120); }, { passive: true });
  // link interni con un popup aperto: prima si chiudono i popup, poi si va alla pagina
  document.addEventListener("click", (e) => {
    if (!pila.length || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href^="#/"]');
    if (!a || a.target || a.closest("[data-nav-propria]")) return; // la ricerca gestisce da sé i suoi risultati
    e.preventDefault();
    vaiA(a.getAttribute("href"));
  }, true);
}

/**
 * Cambia i parametri dell'indirizzo della pagina attuale senza aggiungere passi né ridisegnarla:
 * { g: null } toglie ?g=, { m: "2026-11" } lo scrive. Così un ricaricamento non torna a un giorno o a un filtro
 * già usati, e Indietro/ricarica tornano al mese che guardavi.
 */
export function parametri(cambi) {
  const [base, q = ""] = location.hash.split("?");
  const p = new URLSearchParams(q);
  for (const [k, v] of Object.entries(cambi)) v == null || v === "" ? p.delete(k) : p.set(k, v);
  const s = p.toString();
  const nuovo = base + (s ? `?${s}` : "");
  if (nuovo !== location.hash) history.replaceState(history.state, "", nuovo || "#/");
}
