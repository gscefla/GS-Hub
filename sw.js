// Service worker di GS Hub (dal 1.19.0): fa aprire l'app anche senza rete.
// Dal 1.21.0 i file stanno in tre cache, così un aggiornamento riscarica solo quello che è cambiato:
// - "gshub-app-<versione>": pagina, JS e CSS dell'app (~300 KB), nuova a ogni versione;
// - "gshub-statici-<impronta>": librerie PDF, PDF modello, caratteri e icone (~2 MB), con nomi fissi:
//   si riscaricano solo se cambia il loro contenuto (l'impronta la calcola tools/versione.py);
// - "gshub-firebase-<versione>": librerie Firebase da gstatic, cambiano solo con la versione di Firebase.
// Pagina: prima la rete (così arrivano le versioni nuove), se manca si usa la copia salvata.
// Altri file: prima la copia salvata. Database, accesso Google e Drive non passano di qui (core/offline.js).

const VERSIONE = "1.38.0";
const STATICI_VERSIONE = "9aa7bb747d";
const FIREBASE_VER = "13.4.0";
const CACHE_APP = `gshub-app-${VERSIONE}`;
const CACHE_STATICI = `gshub-statici-${STATICI_VERSIONE}`;
const CACHE_FIREBASE = `gshub-firebase-${FIREBASE_VER}`;
const FIREBASE = `https://www.gstatic.com/firebasejs/${FIREBASE_VER}/`;
const APP = [
  // ELENCO-APP (generato da tools/versione.py)
  "./",
  "css/app.css?v=1.38.0",
  "css/tema-grafite.css?v=1.38.0",
  "js/app.js?v=1.38.0",
  "manifest.webmanifest",
  "js/core/backup-dialogo.js?v=1.38.0",
  "js/core/backup.js?v=1.38.0",
  "js/core/bozze.js?v=1.38.0",
  "js/core/chiusura.js?v=1.38.0",
  "js/core/commesse.js?v=1.38.0",
  "js/core/destinazioni.js?v=1.38.0",
  "js/core/dettaglio-pratiche.js?v=1.38.0",
  "js/core/dettaglio.js?v=1.38.0",
  "js/core/drive.js?v=1.38.0",
  "js/core/ferie-timesheet.js?v=1.38.0",
  "js/core/firma.js?v=1.38.0",
  "js/core/memoria.js?v=1.38.0",
  "js/core/navigazione.js?v=1.38.0",
  "js/core/offline.js?v=1.38.0",
  "js/core/pratiche.js?v=1.38.0",
  "js/core/profilo.js?v=1.38.0",
  "js/core/promemoria.js?v=1.38.0",
  "js/core/ricerca.js?v=1.38.0",
  "js/core/richiesta-pdf.js?v=1.38.0",
  "js/core/rimborso-pdf.js?v=1.38.0",
  "js/core/stato-sync.js?v=1.38.0",
  "js/core/store.js?v=1.38.0",
  "js/core/suggerimenti-commesse.js?v=1.38.0",
  "js/core/ui.js?v=1.38.0",
  "js/core/ute-dialogo.js?v=1.38.0",
  "js/core/ute-modello.js?v=1.38.0",
  "js/core/ute.js?v=1.38.0",
  "js/firebase-config.js?v=1.38.0",
  "js/modules/commesse.js?v=1.38.0",
  "js/modules/dashboard.js?v=1.38.0",
  "js/modules/ferie.js?v=1.38.0",
  "js/modules/impostazioni.js?v=1.38.0",
  "js/modules/presenze.js?v=1.38.0",
  "js/modules/profilo.js?v=1.38.0",
  "js/modules/richieste.js?v=1.38.0",
  "js/modules/rimborsi.js?v=1.38.0",
  "js/modules/todo.js?v=1.38.0",
  "js/version.js?v=1.38.0",
];
const STATICI = [
  // ELENCO-STATICI (generato da tools/versione.py)
  "js/vendor/fontkit-1.1.1.umd.min.js",
  "js/vendor/pdf-lib-1.17.1.esm.min.js",
  "assets/ETI_Matrice_pdl_km_rev9.pdf",
  "assets/RICHIESTA_FERIE_ver10_compilabile.pdf",
  "assets/fonts/HomemadeApple-Regular.ttf",
  "assets/fonts/Inter-Bold.woff2",
  "assets/fonts/Inter-Medium.woff2",
  "assets/fonts/Inter-Regular.woff2",
  "assets/fonts/Inter-SemiBold.woff2",
  "icons/apple-touch-icon.png?v=3",
  "icons/icon-192.png?v=3",
  "icons/icon-512.png?v=3",
];

// Scarica saltando la cache HTTP del browser (GitHub Pages la tiene 10 minuti): niente copie vecchie
const fresco = (url) => new Request(url, { cache: "reload" });

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const app = await caches.open(CACHE_APP);
    await app.addAll(APP.map(fresco));
    // file fissi: solo quelli che la cache attuale non ha ancora (al primo avvio o se è cambiata l'impronta)
    const statici = await caches.open(CACHE_STATICI);
    const mancano = [];
    for (const f of STATICI) if (!(await statici.match(f))) mancano.push(f);
    await statici.addAll(mancano.map(fresco));
    // librerie Firebase: se non si riescono a scaricare ora, si salvano al primo uso
    const fb = await caches.open(CACHE_FIREBASE);
    await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-database.js"].map(async (f) => {
      if (!(await fb.match(FIREBASE + f))) await fb.add(FIREBASE + f).catch(() => {});
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const tenere = [CACHE_APP, CACHE_STATICI, CACHE_FIREBASE];
    for (const k of await caches.keys()) if (k.startsWith("gshub-") && !tenere.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

const STATICI_URL = new Set(STATICI.map((f) => new URL(f, self.registration.scope).href));
function cacheDi(url) {
  if (url.href.startsWith(FIREBASE)) return CACHE_FIREBASE;
  if (STATICI_URL.has(url.href)) return CACHE_STATICI;
  return CACHE_APP;
}

async function primaLaRete(req) {
  const c = await caches.open(CACHE_APP);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) c.put("./", res.clone());
    return res;
  } catch {
    return (await c.match("./")) || (await caches.match("./")) || Response.error();
  }
}

async function primaLaCopia(req, url) {
  const salvata = await caches.match(req);
  if (salvata) return salvata;
  const res = await fetch(req);
  if (res.ok && (res.type === "basic" || res.type === "cors")) (await caches.open(cacheDi(url))).put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate" && url.origin === location.origin) return e.respondWith(primaLaRete(req));
  if (url.origin === location.origin || url.href.startsWith(FIREBASE)) e.respondWith(primaLaCopia(req, url));
});
