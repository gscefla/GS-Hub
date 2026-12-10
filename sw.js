// Service worker di GS Hub (dal 1.19.0): fa aprire l'app anche senza rete.
// - All'installazione scarica tutti i file dell'app (elenco aggiornato da tools/versione.py).
// - Pagina: prima la rete (così arrivano le versioni nuove), se manca si usa la copia salvata.
// - File dell'app e librerie Firebase (gstatic): prima la copia salvata, i nomi hanno già la versione.
// - Database, accesso Google e Drive non passano di qui: senza rete li gestisce js/core/offline.js.

const VERSIONE = "1.19.0";
const CACHE = `gshub-${VERSIONE}`;
const FIREBASE = "https://www.gstatic.com/firebasejs/13.4.0/";
const FILE = [
  // ELENCO-FILE (generato da tools/versione.py)
  "./",
  "css/app.css?v=1.19.0",
  "css/tema-grafite.css?v=1.19.0",
  "js/app.js?v=1.19.0",
  "manifest.webmanifest",
  "js/core/commesse.js?v=1.19.0",
  "js/core/drive.js?v=1.19.0",
  "js/core/ferie-timesheet.js?v=1.19.0",
  "js/core/firma.js?v=1.19.0",
  "js/core/offline.js?v=1.19.0",
  "js/core/pratiche.js?v=1.19.0",
  "js/core/profilo.js?v=1.19.0",
  "js/core/promemoria.js?v=1.19.0",
  "js/core/richiesta-pdf.js?v=1.19.0",
  "js/core/rimborso-pdf.js?v=1.19.0",
  "js/core/stato-sync.js?v=1.19.0",
  "js/core/store.js?v=1.19.0",
  "js/core/suggerimenti-commesse.js?v=1.19.0",
  "js/core/ui.js?v=1.19.0",
  "js/firebase-config.js?v=1.19.0",
  "js/modules/commesse.js?v=1.19.0",
  "js/modules/dashboard.js?v=1.19.0",
  "js/modules/presenze.js?v=1.19.0",
  "js/modules/profilo.js?v=1.19.0",
  "js/modules/richieste.js?v=1.19.0",
  "js/modules/rimborsi.js?v=1.19.0",
  "js/modules/todo.js?v=1.19.0",
  "js/version.js?v=1.19.0",
  "js/vendor/fontkit-1.1.1.umd.min.js",
  "js/vendor/pdf-lib-1.17.1.esm.min.js",
  "assets/ETI_Matrice_pdl_km_rev9.pdf",
  "assets/RICHIESTA_FERIE_ver10_compilabile.pdf",
  "assets/fonts/HomemadeApple-LICENSE.txt",
  "assets/fonts/HomemadeApple-Regular.ttf",
  "assets/fonts/Inter-Bold.woff2",
  "assets/fonts/Inter-LICENSE.txt",
  "assets/fonts/Inter-Medium.woff2",
  "assets/fonts/Inter-Regular.woff2",
  "assets/fonts/Inter-SemiBold.woff2",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png?v=3",
  "icons/icon-192.png?v=3",
  "icons/icon-512.png?v=3",
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(FILE);
    // librerie Firebase: se non si riescono a scaricare ora, si salvano al primo uso
    await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-database.js"].map((f) => c.add(FIREBASE + f).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("gshub-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function primaLaRete(req) {
  const c = await caches.open(CACHE);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) c.put("./", res.clone());
    return res;
  } catch {
    return (await c.match("./")) || (await c.match("./index.html")) || Response.error();
  }
}

async function primaLaCopia(req) {
  const c = await caches.open(CACHE);
  const salvata = await c.match(req);
  if (salvata) return salvata;
  const res = await fetch(req);
  if (res.ok && (res.type === "basic" || res.type === "cors")) c.put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate" && url.origin === location.origin) return e.respondWith(primaLaRete(req));
  if (url.origin === location.origin || url.href.startsWith(FIREBASE)) e.respondWith(primaLaCopia(req));
});
