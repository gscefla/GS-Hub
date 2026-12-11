// Bozze dei moduli compilati a metà (Rimborso km, Ferie e Permessi, scheda commessa).
// Si salvano sul dispositivo (IndexedDB "gshub-bozze") mentre scrivi, e tornano quando riapri il modulo,
// anche dopo aver cambiato pagina o chiuso l'app. Restano finché non generi il PDF, salvi, premi
// "Svuota campi" o "Annulla". Le ricevute del rimborso (immagini e PDF) stanno nella bozza con i loro byte.
// Le bozze più vecchie di 30 giorni si scartano.

const DB = "gshub-bozze", STORE = "bozze", DURATA = 30 * 864e5;
let db = null;

function apri() {
  if (db) return db;
  db = new Promise((ok, ko) => {
    if (!("indexedDB" in window)) return ko(new Error("IndexedDB non disponibile"));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  }).catch((e) => { db = null; throw e; });
  return db;
}

async function op(modo, fn) {
  const d = await apri();
  return new Promise((ok, ko) => {
    const t = d.transaction(STORE, modo);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(r?.result);
    t.onerror = () => ko(t.error);
  });
}

/** La bozza salvata (dati come li hai passati a salvaBozza) oppure null. */
export async function leggiBozza(chiave) {
  try {
    const b = await op("readonly", (s) => s.get(chiave));
    if (!b) return null;
    if (Date.now() - b.quando > DURATA) { cancellaBozza(chiave); return null; }
    return b.dati;
  } catch { return null; }
}

export async function cancellaBozza(chiave) {
  try { await op("readwrite", (s) => s.delete(chiave)); } catch { /* niente bozze su questo dispositivo */ }
}

/**
 * Salvataggio a scatti: salva(dati) aspetta una pausa nella scrittura, subito() salva quello in sospeso
 * (da chiamare uscendo dalla pagina), annulla() lascia perdere quello in sospeso (dopo Svuota / Genera).
 */
export function salvataggioBozza(chiave, leggi, ms = 400) {
  let timer = null;
  const scrivi = () => { timer = null; const dati = leggi(); op("readwrite", (s) => s.put({ quando: Date.now(), dati }, chiave)).catch(() => {}); };
  return {
    salva() { clearTimeout(timer); timer = setTimeout(scrivi, ms); },
    subito() { if (timer) { clearTimeout(timer); scrivi(); } },
    annulla() { clearTimeout(timer); timer = null; },
  };
}

/** Valori dei campi con un nome: testo e menu come stringa, caselle come true/false, radio come valore scelto. */
export function campiForm(form, salta = []) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || salta.includes(el.name) || el.type === "file" || el.type === "button" || el.type === "submit") continue;
    if (el.type === "checkbox") out[el.name] = el.checked;
    else if (el.type === "radio") { if (el.checked) out[el.name] = el.value; }
    else out[el.name] = el.value;
  }
  return out;
}

/** Rimette i valori di campiForm nel modulo (i campi che non ci sono più si ignorano). */
export function riempiForm(form, campi) {
  for (const [k, v] of Object.entries(campi || {})) {
    const el = form.elements[k];
    if (!el) continue;
    if (el instanceof RadioNodeList || el.length > 1 && el[0]?.type === "radio") {
      [...el].forEach((r) => { r.checked = r.value === v; });
    } else if (el.type === "checkbox") el.checked = !!v;
    else el.value = v ?? "";
  }
}

/** Chiave della bozza per utente: due account sullo stesso dispositivo non si mescolano. */
export const chiaveBozza = (store, nome) => `${store.user?.uid || "anonimo"}:${nome}`;

/** Uscendo da GS Hub (Profilo → Esci) le bozze dell'utente si tolgono dal dispositivo. */
export async function cancellaBozzeUtente(uid) {
  try {
    const chiavi = await op("readonly", (s) => s.getAllKeys());
    const mie = (chiavi || []).filter((k) => String(k).startsWith(`${uid}:`));
    if (mie.length) await op("readwrite", (s) => { mie.forEach((k) => s.delete(k)); });
  } catch { /* niente bozze */ }
}
