// Google Drive: carica file nella cartella "GS Hub/<commessa>" dell'utente.
// Usa lo scope drive.file: l'app vede SOLO i file e le cartelle che ha creato lei.

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const CARTELLA_RADICE = "GS Hub";
const FOLDER = "application/vnd.google-apps.folder";

export class DriveScaduto extends Error {}

async function chiama(token, url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${token}`, ...(opt.headers || {}) } });
  if (r.status === 401) throw new DriveScaduto("Accesso a Drive scaduto");
  if (!r.ok) {
    let msg = `Drive ha risposto ${r.status}`;
    try { const j = await r.json(); msg = j.error?.message || msg; } catch {}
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

/** Cartella "GS Hub/<nome>" (la crea se manca): es. "Rimborsi km", "Richieste". */
export async function cartellaSezione(token, nome) {
  const radice = await trovaOCreaCartella(token, CARTELLA_RADICE);
  return trovaOCreaCartella(token, nome, radice);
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

/** Contenuto di un file creato dall'app, come Blob (per anteprime e "Scarica"). */
export async function scaricaFile(token, id) {
  const r = await chiama(token, `${API}/files/${id}?alt=media`);
  return r.blob();
}
