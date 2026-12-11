// Google Drive: carica file nella cartella "GS Hub/<commessa>" dell'utente.
// Usa lo scope drive.file: l'app vede SOLO i file e le cartelle che ha creato lei.

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const CARTELLA_RADICE = "GS Hub";
const FOLDER = "application/vnd.google-apps.folder";

export class DriveScaduto extends Error {}
/** Il token non ha il permesso per Drive (casella di Google Drive non spuntata nella finestra di Google). */
export class DrivePermesso extends DriveScaduto {}
export const MSG_PERMESSO = "nella finestra di Google va spuntata la casella di Google Drive";

/* --- Stato per l'indicatore generale (core/stato-sync.js) e per il Profilo ---
   Caricamenti in corso (nome e avanzamento) + avviso quando cambia il collegamento.
   store.js manda "gs:drive" su window quando si collega o si scollega. */
const caricamenti = new Map();
const bus = new EventTarget();
const avvisa = () => bus.dispatchEvent(new Event("cambio"));
window.addEventListener("gs:drive", avvisa);
let nCaricamenti = 0;

/** File in caricamento su Drive: [{ nome, p }] con p da 0 a 1. */
export const caricamentiDrive = () => [...caricamenti.values()];
/** cb() a ogni cambio: collegato/scollegato, caricamento iniziato, avanzato o finito. */
export function onDrive(cb) { bus.addEventListener("cambio", cb); return () => bus.removeEventListener("cambio", cb); }

async function chiama(token, url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${token}`, ...(opt.headers || {}) } });
  if (r.status === 401) throw new DriveScaduto("Accesso a Drive scaduto");
  if (!r.ok) {
    let msg = `Drive ha risposto ${r.status}`, motivo = "";
    try { const j = await r.json(); msg = j.error?.message || msg; motivo = j.error?.errors?.[0]?.reason || j.error?.details?.[0]?.reason || ""; } catch {}
    if (r.status === 403 && (/insufficient.*scope/i.test(msg) || /insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT/.test(motivo)))
      throw new DrivePermesso("Manca il permesso per Drive: " + MSG_PERMESSO);
    throw new Error(msg);
  }
  return r;
}

const escQ = (s) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

async function trovaOCreaCartella(token, nome, padre) {
  const q = `name='${escQ(nome)}' and mimeType='${FOLDER}' and trashed=false` + (padre ? ` and '${padre}' in parents` : "");
  const r = await chiama(token, `${API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`);
  const { files } = await r.json();
  if (files?.length) return files[0].id;
  const c = await chiama(token, `${API}/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nome, mimeType: FOLDER, ...(padre ? { parents: [padre] } : {}) }),
  });
  return (await c.json()).id;
}

/** Cartella della commessa (la crea se manca). Riusa l'id se già noto. */
export async function cartellaCommessa(token, nomeCommessa, idNoto) {
  if (idNoto) {
    try {
      const r = await chiama(token, `${API}/files/${idNoto}?fields=id,trashed`);
      const f = await r.json();
      if (!f.trashed) return idNoto;
    } catch (e) { if (e instanceof DriveScaduto) throw e; }
  }
  const radice = await trovaOCreaCartella(token, CARTELLA_RADICE);
  return trovaOCreaCartella(token, nomeCommessa, radice);
}

/** Carica un file (anche grande) con upload "resumable". Restituisce { id, name, webViewLink, size }. */
export async function caricaFile(token, file, cartellaId, onProgress) {
  const chiave = ++nCaricamenti;
  caricamenti.set(chiave, { nome: file.name, p: 0 });
  avvisa();
  let ultimo = 0;
  const avanza = (p) => {
    caricamenti.set(chiave, { nome: file.name, p });
    if (p === 1 || Date.now() - ultimo > 250) { ultimo = Date.now(); avvisa(); }
    onProgress?.(p);
  };
  // Tolto con un attimo di ritardo: più file di fila non fanno lampeggiare l'indicatore
  const fine = () => setTimeout(() => { caricamenti.delete(chiave); avvisa(); }, 700);
  try { return await caricaUno(token, file, cartellaId, avanza); }
  finally { fine(); }
}

async function caricaUno(token, file, cartellaId, onProgress) {
  const init = await chiama(token, `${UPLOAD}?uploadType=resumable&fields=id,name,webViewLink,size,mimeType`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": file.type || "application/octet-stream" },
    body: JSON.stringify({ name: file.name, parents: [cartellaId] }),
  });
  const sessione = init.headers.get("Location");
  if (!sessione) throw new Error("Drive non ha aperto il caricamento");
  return new Promise((ok, ko) => {
    const x = new XMLHttpRequest();
    x.open("PUT", sessione);
    x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? ok(JSON.parse(x.responseText)) : ko(new Error(`Caricamento non riuscito (${x.status})`)));
    x.onerror = () => ko(new Error("Errore di rete durante il caricamento"));
    x.send(file);
  });
}

/** Sposta il file nel cestino di Drive (recuperabile per 30 giorni). */
export async function cestinaFile(token, id) {
  await chiama(token, `${API}/files/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trashed: true }),
  });
}

/** Cartella "GS Hub/<percorso>" (la crea se manca): es. "Richieste/Rimborso km". */
export async function cartellaSezione(token, percorso) {
  await riordinaCartelle(token);
  let id = await trovaOCreaCartella(token, CARTELLA_RADICE);
  for (const nome of percorso.split("/")) id = await trovaOCreaCartella(token, nome, id);
  return id;
}

/* Struttura su Drive (dal 1.27.1, richiesta di Giulio):
     GS Hub / Richieste / Rimborso km        (una sottocartella per rimborso)
     GS Hub / Richieste / Ferie e Permessi   (i PDF delle richieste)
   Prima erano "GS Hub / Rimborsi km" e i PDF sciolti in "GS Hub / Richieste".
   Al primo salvataggio si spostano: la cartella dei rimborsi intera, i PDF uno per uno.
   Gli id dei file non cambiano, quindi i link salvati nelle pratiche restano validi. */
export const PERCORSO_RIMBORSI = "Richieste/Rimborso km";
export const PERCORSO_FERIE = "Richieste/Ferie e Permessi";
const RIORDINO = "gs:drive-riordino-1";

async function figli(token, padre, soloCartelle) {
  const q = `'${padre}' in parents and trashed=false` + (soloCartelle === true ? ` and mimeType='${FOLDER}'` : soloCartelle === false ? ` and mimeType!='${FOLDER}'` : "");
  const r = await chiama(token, `${API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType)&pageSize=1000&spaces=drive`);
  return (await r.json()).files || [];
}
async function sposta(token, id, da, a, nome) {
  await chiama(token, `${API}/files/${id}?addParents=${a}&removeParents=${da}&fields=id`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(nome ? { name: nome } : {}),
  });
}

export async function riordinaCartelle(token) {
  if (localStorage.getItem(RIORDINO)) return;
  const radice = await trovaOCreaCartella(token, CARTELLA_RADICE);
  const inRadice = await figli(token, radice, true);
  const vecchiaRimborsi = inRadice.find((f) => f.name === "Rimborsi km");
  const vecchiaRichieste = inRadice.find((f) => f.name === "Richieste");
  if (vecchiaRimborsi || vecchiaRichieste) {
    const richieste = vecchiaRichieste?.id || await trovaOCreaCartella(token, "Richieste", radice);
    if (vecchiaRimborsi) {
      const giaNuova = (await figli(token, richieste, true)).find((f) => f.name === "Rimborso km");
      if (!giaNuova) await sposta(token, vecchiaRimborsi.id, radice, richieste, "Rimborso km");
      else {
        for (const f of await figli(token, vecchiaRimborsi.id)) await sposta(token, f.id, vecchiaRimborsi.id, giaNuova.id);
        await cestinaFile(token, vecchiaRimborsi.id);
      }
    }
    const pdf = await figli(token, richieste, false);
    if (pdf.length) {
      const ferie = await trovaOCreaCartella(token, "Ferie e Permessi", richieste);
      for (const f of pdf) await sposta(token, f.id, richieste, ferie);
    }
  }
  localStorage.setItem(RIORDINO, "1");
}

/** Crea sempre una cartella nuova (anche se ne esiste una con lo stesso nome). Restituisce { id, webViewLink }. */
export async function creaCartella(token, nome, padre) {
  const c = await chiama(token, `${API}/files?fields=id,webViewLink`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nome, mimeType: FOLDER, parents: [padre] }),
  });
  return c.json();
}

/** Cartella principale "GS Hub" se esiste già (senza crearla): { id, webViewLink } o null. */
export async function cartellaPrincipale(token) {
  const q = `name='${escQ(CARTELLA_RADICE)}' and mimeType='${FOLDER}' and trashed=false and 'root' in parents`;
  const r = await chiama(token, `${API}/files?q=${encodeURIComponent(q)}&fields=files(id,webViewLink)&spaces=drive`);
  const { files } = await r.json();
  return files?.[0] || null;
}

/** Contenuto di un file creato dall'app, come Blob (per anteprime e "Scarica"). */
export async function scaricaFile(token, id) {
  const r = await chiama(token, `${API}/files/${id}?alt=media`);
  return r.blob();
}
