// Risorse condivise dai moduli che generano PDF (Rimborso km, Richieste).

// Firma "scritta a mano": carattere Homemade Apple (Apache 2.0) incorporato con fontkit (MIT).
const URL_FONT_FIRMA = "assets/fonts/HomemadeApple-Regular.ttf";
const URL_FONTKIT = "js/vendor/fontkit-1.1.1.umd.min.js";
let firma = null;
export async function caricaFirma() {
  if (firma) return firma;
  if (!window.fontkit) {
    await new Promise((ok, ko) => {
      const sc = document.createElement("script");
      sc.src = URL_FONTKIT; sc.onload = ok; sc.onerror = () => ko(new Error("fontkit non caricato"));
      document.head.appendChild(sc);
    });
  }
  const r = await fetch(URL_FONT_FIRMA);
  if (!r.ok) throw new Error("carattere della firma non trovato");
  firma = { fontkit: window.fontkit, font: new Uint8Array(await r.arrayBuffer()), size: 14, base: 1 };
  return firma;
}

// Scarica (una volta per sessione) un PDF incluso nel sito, es. una matrice.
const cache = new Map();
export async function scaricaPdf(url) {
  if (!cache.has(url)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`file non trovato: ${url}`);
    cache.set(url, new Uint8Array(await r.arrayBuffer()));
  }
  return cache.get(url);
}
