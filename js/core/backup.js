// Backup dei dati su Google Drive (dal 1.36.0).
// Una volta ogni tanto (di base: ogni 7 giorni), alla prima apertura dell'app, si salva un file JSON con tutti
// i dati dell'utente nella cartella Drive "GS Hub/Backup" (backup_AAAA-MM-GG.json). Si tengono le ultime N copie
// (di base 8): le più vecchie vanno nel cestino di Drive.
// Se l'accesso a Drive va rinnovato (serve un clic per il popup di Google) o Drive non è collegato, il backup
// non parte da solo: la Dashboard mostra "Backup da fare" con un pulsante.
// I file già su Drive (PDF, ricevute, allegati) non si copiano: nel backup restano i loro collegamenti.
// Impostazioni in profilo.backup = { attivo, ogniGiorni, copie }; ultimo backup in users/{uid}/backup/stato
// (letto da tutti i dispositivi, così telefono e computer non lo rifanno due volte).

import { cartellaSezione, caricaFile, cestinaFile, elencoFile, scaricaFile, DriveScaduto, DrivePermesso, MSG_PERMESSO } from "./drive.js";
import { COLL_PROFILO, ID_PROFILO } from "./profilo.js";
import { VERSIONE } from "../version.js";

export const COLL_BACKUP = "backup";
const ID_STATO = "stato";
const PERCORSO = "Backup";
const FORMATO = 1;

/** Cosa c'è nel backup: tutte le collezioni dell'utente (tranne lo stato del backup stesso). */
export const COLLEZIONI = [
  { id: "presenze", label: "Giorni del Timesheet" },
  { id: "commesse", label: "Commesse" },
  { id: "allegati", label: "File caricati nelle commesse" },
  { id: "todo", label: "Attività" },
  { id: "rimborsi", label: "Rimborsi km" },
  { id: "richieste", label: "Ferie e permessi" },
  { id: "destinazioni", label: "Rubrica destinazioni" },
  { id: "ute", label: "Report UTE generati" },
  { id: COLL_PROFILO, label: "Profilo e impostazioni" },
];

export const BACKUP_DEFAULT = { attivo: true, ogniGiorni: 7, copie: 8 };
export const SCELTE_FREQUENZA = [[1, "ogni giorno"], [3, "ogni 3 giorni"], [7, "ogni settimana"], [14, "ogni 2 settimane"], [30, "ogni mese"]];
export const SCELTE_COPIE = [3, 5, 8, 12, 20];

export function impostazioni(profilo) {
  const b = profilo?.backup && typeof profilo.backup === "object" ? profilo.backup : {};
  return { ...BACKUP_DEFAULT, ...b };
}

/** "circa due mesi" per 8 copie settimanali: quanto indietro si può tornare */
export function copertura(imp) {
  const g = imp.ogniGiorni * imp.copie;
  if (g < 14) return `circa ${g} giorni`;
  if (g < 60) return `circa ${Math.round(g / 7)} settimane`;
  if (g < 365) return `circa ${Math.round(g / 30)} mesi`;
  return "più di un anno";
}

/* ---------- Stato condiviso (Dashboard e Profilo lo ascoltano) ---------- */
const bus = new EventTarget();
let stato = { caricato: false, ultimo: null, inCorso: false, daFare: false, motivo: "", errore: "" };
const cambia = (s) => { stato = { ...stato, ...s }; bus.dispatchEvent(new Event("cambio")); };
export const statoBackup = () => stato;
export function onBackup(cb) { bus.addEventListener("cambio", cb); return () => bus.removeEventListener("cambio", cb); }

const GIORNO = 864e5;
const scaduto = (ultimo, imp) => !ultimo?.quando || Date.now() - ultimo.quando >= imp.ogniGiorni * GIORNO - 3600e3; // un'ora di margine
const pad = (n) => String(n).padStart(2, "0");
const isoOggi = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const disponibile = (store) => store.mode === "firebase" && typeof store.collegaDrive === "function";

/** Giorni passati dall'ultimo backup (null se non ce n'è). */
export const giorniDa = (ultimo) => (ultimo?.quando ? Math.floor((Date.now() - ultimo.quando) / GIORNO) : null);

/** Legge l'ultimo backup dal database, se non l'ha già fatto il controllo all'avvio (per il Profilo). */
export async function caricaStato(store) {
  if (stato.caricato || !disponibile(store)) return;
  try { cambia({ caricato: true, ultimo: await store.get(COLL_BACKUP, ID_STATO) }); } catch {}
}

/**
 * All'avvio (dopo il login): legge lo stato e, se è ora, fa il backup in background.
 * Non apre mai finestre: se serve un clic, segna "da fare" per la Dashboard.
 */
export async function controllaBackup(store, profilo) {
  if (!disponibile(store)) return;
  let ultimo = null;
  try { ultimo = await store.get(COLL_BACKUP, ID_STATO); } catch { return; }
  const imp = impostazioni(profilo);
  cambia({ caricato: true, ultimo, daFare: false, motivo: "", errore: "" });
  if (!imp.attivo || !scaduto(ultimo, imp) || !navigator.onLine) return;
  if (!store.driveCollegato()) return cambia({ daFare: true, motivo: "drive" });
  const token = store.driveTokenSalvato();
  if (!token) return cambia({ daFare: true, motivo: "accesso" });
  try { await eseguiBackup(store, token, imp); }
  catch (e) { console.warn("Backup automatico", e); }
}

/**
 * Backup subito, da un clic (Dashboard "Fai il backup", Profilo "Fai ora").
 * Va chiamata all'inizio del clic, prima di ogni await: se serve, apre il popup di Google.
 */
export async function backupOra(store, profilo, opz = {}) {
  const attesa = ottieniToken(store);
  return eseguiBackup(store, await attesa, impostazioni(profilo), opz);
}

/** Token Drive dentro un clic (collega Drive se non lo è). */
export function ottieniToken(store) {
  const collega = store.driveCollegato() ? null : store.collegaDrive();
  if (!collega) store.preparaDrive();
  return (async () => {
    if (collega) await collega;
    const t = await store.attendiDrive();
    if (!t) throw new Error("Serve confermare l'accesso a Drive: premi di nuovo il pulsante.");
    return t;
  })();
}

/** Messaggio leggibile per un errore di Drive (e dimentica il token se non vale più). */
export function messaggioErrore(store, e) {
  if (e instanceof DrivePermesso) { store.dimenticaDrive?.(); return `Manca il permesso per Drive: ${MSG_PERMESSO}.`; }
  if (e instanceof DriveScaduto) { store.dimenticaDrive?.(); return "L'accesso a Drive è scaduto: premi di nuovo il pulsante."; }
  if (e?.code === "auth/popup-closed-by-user") return "Finestra di Google chiusa: Drive non collegato.";
  if (e?.rete) return "Serve la connessione a internet.";
  return e?.code || e?.message || String(e);
}

/** Tutti i dati dell'utente come oggetto JSON. */
export async function raccogliDati(store) {
  store.dimenticaLetture?.();   // dati freschi, non la memoria breve delle letture
  const dati = {};
  for (const c of COLLEZIONI) {
    const lista = await store.list(c.id);
    dati[c.id] = Object.fromEntries(lista.map(({ id, ...d }) => [id, d]));
  }
  return {
    app: "GS Hub", tipo: "backup", formato: FORMATO, versione: VERSIONE,
    creato: new Date().toISOString(), account: store.user?.email || "", uid: store.user?.uid || "",
    dati,
  };
}

let inCorso = null;
/** Crea il backup su Drive, toglie le copie in più, aggiorna lo stato. opz.nota: suffisso del nome (es. "prima-del-ripristino"). */
export function eseguiBackup(store, token, imp, opz = {}) {
  if (inCorso && !opz.nota) return inCorso;
  const lavoro = (async () => {
    cambia({ inCorso: true, errore: "" });
    try {
      const contenuto = await raccogliDati(store);
      const nome = `backup_${isoOggi()}${opz.nota ? "_" + opz.nota : ""}.json`;
      const file = new File([JSON.stringify(contenuto)], nome, { type: "application/json" });
      const cartella = await cartellaSezione(token, PERCORSO);
      const f = await caricaFile(token, file, cartella);
      // copie in più: lo stesso nome rifatto oggi e quelle oltre il numero da tenere (vanno nel cestino di Drive)
      try {
        const tutti = await elencoFile(token, cartella);
        const backup = tutti.filter((x) => /^backup_.*\.json$/.test(x.name));
        const vecchi = backup.filter((x) => x.id !== f.id && x.name === nome);
        const restano = backup.filter((x) => !vecchi.includes(x));
        vecchi.push(...restano.slice(Math.max(1, Number(imp.copie) || BACKUP_DEFAULT.copie)));
        for (const x of vecchi) await cestinaFile(token, x.id).catch((e) => console.warn("Backup vecchio non tolto", e));
      } catch (e) { console.warn("Pulizia dei backup", e); }
      const ultimo = { quando: Date.now(), nome, driveId: f.id, link: f.webViewLink || "", dimensione: file.size, cartella };
      await store.set(COLL_BACKUP, ID_STATO, ultimo);
      cambia({ ultimo, daFare: false, motivo: "", errore: "", caricato: true });
      return ultimo;
    } catch (e) {
      cambia({ daFare: true, motivo: "errore", errore: messaggioErrore(store, e) });
      throw e;
    } finally { cambia({ inCorso: false }); }
  })();
  if (!opz.nota) inCorso = lavoro.finally(() => { inCorso = null; });
  return lavoro;
}

/** Impostazioni cambiate nel Profilo. */
export async function salvaImpostazioni(store, imp) {
  await store.update(COLL_PROFILO, ID_PROFILO, { backup: imp });
  if (!imp.attivo) cambia({ daFare: false });
  else if (stato.caricato) cambia({ daFare: stato.daFare || scaduto(stato.ultimo, imp), motivo: stato.motivo || "accesso" });
}

/* ---------- Ripristino ---------- */

/** Backup presenti su Drive, dal più recente. */
export async function elencoBackup(token) {
  const cartella = await cartellaSezione(token, PERCORSO);
  const tutti = await elencoFile(token, cartella);
  return tutti.filter((x) => /^backup_.*\.json$/.test(x.name));
}

/** Legge un backup scaricato da Drive. */
export async function scaricaBackup(token, id) {
  return leggiBackup(await (await scaricaFile(token, id)).text());
}

/** Controlla il testo di un file di backup e lo restituisce come oggetto (errore se non è un backup di GS Hub). */
export function leggiBackup(testo) {
  let b;
  try { b = JSON.parse(testo); } catch { throw new Error("Il file non è un backup di GS Hub (non è un JSON valido)."); }
  if (b?.app !== "GS Hub" || b?.tipo !== "backup" || !b.dati || typeof b.dati !== "object") throw new Error("Il file non è un backup di GS Hub.");
  if (b.formato > FORMATO) throw new Error(`Backup fatto con una versione più nuova di GS Hub (${b.versione}): aggiorna l'app e riprova.`);
  return b;
}

/** Per l'anteprima: per ogni collezione quanti elementi ci sono nel backup e adesso. */
export async function confronto(store, backup) {
  store.dimenticaLetture?.();
  const out = [];
  for (const c of COLLEZIONI) {
    if (!(c.id in backup.dati)) continue;
    let adesso = null;
    try { adesso = (await store.list(c.id)).length; } catch {}
    out.push({ ...c, backup: Object.keys(backup.dati[c.id] || {}).length, adesso });
  }
  return out;
}

/**
 * Sostituisce i dati attuali con quelli del backup, collezione per collezione:
 * si scrivono gli elementi del backup e si tolgono quelli che nel backup non c'erano.
 * onAvanza(fatti, totale) per la barra di avanzamento.
 */
export async function ripristina(store, backup, onAvanza) {
  store.dimenticaLetture?.();
  const lavori = [];
  for (const c of COLLEZIONI) {
    if (!(c.id in backup.dati)) continue;
    const nuovi = backup.dati[c.id] || {};
    const attuali = await store.list(c.id);
    for (const d of attuali) if (!(d.id in nuovi)) lavori.push(() => store.remove(c.id, d.id));
    for (const [id, d] of Object.entries(nuovi)) {
      const { aggiornato, ...dati } = d;
      lavori.push(() => store.set(c.id, id, dati));
    }
  }
  let fatti = 0;
  onAvanza?.(0, lavori.length);
  // qualche scrittura alla volta: più veloce di una per una, senza intasare la connessione
  const coda = [...lavori];
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (coda.length) { await coda.shift()(); onAvanza?.(++fatti, lavori.length); }
  }));
  store.dimenticaLetture?.();
  return lavori.length;
}

/* ---------- Avviso in Dashboard ---------- */
const NASCOSTO = "gs:backup-nascosto";
export const nascostoOggi = () => localStorage.getItem(NASCOSTO) === isoOggi();
export const nascondiOggi = () => localStorage.setItem(NASCOSTO, isoOggi());

export const ICONA_BACKUP = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z"/></svg>';

/** Data e ora leggibili di un backup */
export const quandoBackup = (ms) => new Date(ms).toLocaleString("it-IT", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const fmtPeso = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
