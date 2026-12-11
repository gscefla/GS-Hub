// Dettaglio in sola lettura di una pratica generata (Rimborso km, Richieste) e salvataggio su Google Drive
// del PDF generato e delle ricevute, nella cartella "GS Hub/<sezione>" (come gli allegati delle commesse).
// Su computer è una finestra al centro; su telefono occupa tutta la pagina e si chiude con la X.

import { registraPopup } from "./navigazione.js";
import { esc, flash, icons } from "./ui.js";
import { htmlStato, cambiaStato } from "./pratiche.js";
import { caricaFile, cartellaSezione, creaCartella, scaricaFile, DriveScaduto, DrivePermesso, MSG_PERMESSO } from "./drive.js";

export const ic = {
  drive: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M5.6 1.5h4.8l4.9 8.4-2.4 4.1H3.1L.7 9.9Zm.9 1.5L2.4 9.9h3.3L9.6 3Zm4.6.8L8.8 7l2.9 4.9h1.9l.8-1.4Zm-2.9 5.7L6.4 12.5h5.5L10 9.5Z"/></svg>',
  x: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z"/></svg>',
  copy: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>',
  file: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h9.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 9 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z"/></svg>',
  image: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M16 13.25A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25V2.75C0 1.784.784 1 1.75 1h12.5c.966 0 1.75.784 1.75 1.75ZM1.75 2.5a.25.25 0 0 0-.25.25v10.5c0 .138.112.25.25.25h.94l.03-.03 6.077-6.078a1.75 1.75 0 0 1 2.412-.06L14.5 10.31V2.75a.25.25 0 0 0-.25-.25Zm12.5 11a.25.25 0 0 0 .25-.25v-.917l-4.298-3.889a.25.25 0 0 0-.344.009L4.81 13.5ZM7 6a2 2 0 1 1-3.999.001A2 2 0 0 1 7 6ZM5.5 6a.5.5 0 1 0-1 0 .5.5 0 0 0 1 0Z"/></svg>',
  esterno: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M3.75 2h3.5a.75.75 0 0 1 0 1.5h-3.5a.25.25 0 0 0-.25.25v8.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-3.5a.75.75 0 0 1 1.5 0v3.5A1.75 1.75 0 0 1 12.25 14h-8.5A1.75 1.75 0 0 1 2 12.25v-8.5C2 2.784 2.784 2 3.75 2Zm6.854-1h4.146a.25.25 0 0 1 .25.25v4.146a.25.25 0 0 1-.427.177L13.03 4.03 9.28 7.78a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042l3.75-3.75-1.543-1.543A.25.25 0 0 1 10.604 1Z"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/></svg>',
  svuota: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.344 2.343h-.001a8 8 0 0 1 11.314 11.314A8.002 8.002 0 0 1 .234 10.089a8 8 0 0 1 2.11-7.746Zm1.06 10.253a6.5 6.5 0 1 0 9.108-9.275 6.5 6.5 0 0 0-9.108 9.275ZM6.03 4.97 8 6.94l1.97-1.97a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l1.97 1.97a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-1.97 1.97a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734L6.94 8 4.97 6.03a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018Z"/></svg>',
  alert: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
};

export const driveDisponibile = (store) => typeof store?.collegaDrive === "function";
const tokenDrive = (store) => store.driveTokenSalvato?.() || null;
const fmtKB = (n) => (n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round((n || 0) / 1024)) + " KB");

/**
 * Carica su Drive i file di una pratica, in "GS Hub/<sezione>" oppure in una sua sottocartella nuova.
 * file: [{ nome, bytes, tipo }]. Restituisce { cartella: { driveId, url } | null, file: [{ nome, driveId, url, dimensione, tipo }] }.
 */
export async function salvaSuDrive(store, { sezione, sottocartella, file }, onProgress) {
  const t = tokenDrive(store) || await store.attendiDrive?.();
  if (!t) throw new DriveScaduto("Serve l'accesso a Drive");
  let cartella = await cartellaSezione(t, sezione), info = null;
  if (sottocartella) { info = await creaCartella(t, sottocartella, cartella); cartella = info.id; }
  const out = [];
  for (const [i, f] of file.entries()) {
    const r = await caricaFile(t, new File([f.bytes], f.nome, { type: f.tipo }), cartella, (p) => onProgress?.(i + p, file.length));
    out.push({ nome: r.name || f.nome, driveId: r.id, url: r.webViewLink || "", dimensione: Number(r.size) || f.bytes.length, tipo: f.tipo });
  }
  return { cartella: info ? { driveId: info.id, url: info.webViewLink || "" } : null, file: out };
}

/** Token per Drive: se manca apre il popup Google (solo dentro un clic). */
async function tokenOCollega(store) {
  return tokenDrive(store) || store.collegaDrive();
}

/**
 * Riquadro "Salvato su Drive" sotto il PDF appena generato (e nel dettaglio, se il salvataggio manca).
 * lavoro(): { sezione, sottocartella, file } oppure null se è già stato salvato.
 * fatto(res): salva nei dati della pratica dove sono finiti i file; restituisce { url, testo } da mostrare.
 */
export function salvataggioDrive(el, store, { id, lavoro, fatto, auto = true }) {
  el.classList.add("dt-drive");
  el.dataset.pratica = id;
  if (!driveDisponibile(store)) {
    el.innerHTML = `<span class="dt-drive-testo text-muted">${ic.drive}In modalità locale PDF e ricevute non vengono salvati.</span>`;
    return;
  }
  const bottone = (msg, cls = "") => {
    el.innerHTML = `<span class="dt-drive-testo ${cls}">${cls ? ic.alert : ic.drive}${esc(msg)}</span>
      <button class="btn btn-sm" type="button">${ic.drive}<span>${tokenDrive(store) || store.driveCollegato?.() ? "Salva su Drive" : "Collega Drive e salva"}</span></button>`;
    el.querySelector("button").addEventListener("click", async () => {
      try { await tokenOCollega(store); }
      catch (err) { if (err?.code !== "auth/popup-closed-by-user") flash("Collegamento a Drive non riuscito: " + (err.code || err.message), "error", 9000); return; }
      avvia();
    });
  };
  const avvia = async () => {
    const l = lavoro();
    if (!l) return;
    el.innerHTML = `<span class="dt-drive-testo"><span class="dt-giro"></span><span class="dt-prog">Salvataggio su Drive…</span></span>`;
    try {
      const res = await salvaSuDrive(store, l, (n, tot) => {
        const p = el.querySelector(".dt-prog");
        if (p) p.textContent = `Salvataggio su Drive… ${Math.min(tot, Math.floor(n) + 1)} di ${tot}`;
      });
      const m = await fatto(res);
      mostraSalvato(id, m);
    } catch (err) {
      console.error(err);
      if (err instanceof DrivePermesso) { store.dimenticaDrive?.(); bottone(`Non salvato: manca il permesso per Drive. Premi il pulsante: ${MSG_PERMESSO}.`, "dt-avviso"); }
      else if (err instanceof DriveScaduto) { store.dimenticaDrive?.(); bottone("PDF e ricevute non sono ancora salvati su Drive: premi il pulsante per rinnovare l'accesso.", "dt-avviso"); }
      else bottone("Non salvato su Drive: " + err.message, "dt-avviso");
    }
  };
  // Con Drive collegato si salva da solo: se l'accesso era da rinnovare, il rinnovo è partito col clic su Genera
  if (auto && (tokenDrive(store) || store.driveInRinnovo?.())) avvia();
  else bottone("PDF e ricevute non sono ancora sul tuo Drive.");
}

/** Aggiorna tutti i riquadri della stessa pratica (pagina e dettaglio aperto). */
export function mostraSalvato(id, { url, testo }) {
  document.querySelectorAll(`.dt-drive[data-pratica="${CSS.escape(id)}"]`).forEach((el) => {
    el.innerHTML = `<span class="dt-drive-testo dt-ok">${ic.check}Salvato su Drive</span>
      ${url ? `<a class="dt-drive-link text-small" href="${esc(url)}" target="_blank" rel="noopener">${ic.drive}<span>${esc(testo)}</span></a>` : ""}`;
  });
}

// Campi su due colonne: [etichetta, html, largo]. Un campo rimasto da solo in una riga prende tutta la larghezza.
function campiInGriglia(campi) {
  const c = campi.filter(([, v]) => v).map(([k, v, largo]) => [k, v, !!largo]);
  let col = 0;
  c.forEach((x, i) => {
    if (x[2]) { col = 0; return; }
    if (col === 0 && (i === c.length - 1 || c[i + 1][2])) { x[2] = true; return; }
    col = 1 - col;
  });
  return c;
}

/**
 * Apre il dettaglio in sola lettura.
 * o: { store, icona, tipo, titolo, stato: { label, cls, quando } | { coll, voce, onStato(prima) } (menu modificabile), creato, campi: [[etichetta, html]], nota,
 *      pdf: { nome, driveId, url, dimensione, pagine } | null, senzaPdf(el) → riempie il riquadro se il PDF manca,
 *      allegati: { titolo, voci: [{ nome, descr, importo, driveId, url, tipo }], totale } | null,
 *      cartella: { url } | null, riepilogo: testo da copiare, copia: { href, label } }
 */
export function apriDettaglio(o) {
  // un dettaglio già aperto (es. riaperto per mostrare i dati aggiornati) lascia il posto al nuovo, con lo stesso passo di cronologia
  const vecchio = document.querySelector("dialog.Dettaglio");
  let fatto = vecchio?.open ? vecchio._fatto : null;
  if (vecchio) { vecchio._sostituito = true; vecchio.close(); vecchio.remove(); }
  const dlg = document.createElement("dialog");
  dlg.className = "Dettaglio";
  dlg.setAttribute("aria-labelledby", "dt-titolo");
  const quando = o.creato ? new Date(o.creato) : null;
  const generato = quando && !Number.isNaN(+quando)
    ? `Generato il ${quando.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "2-digit" })} alle ${quando.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}` : "";
  const voci = o.allegati?.voci || [];
  const pdf = o.pdf;

  dlg.innerHTML = `
    <div class="Dettaglio-box">
      <header class="Dettaglio-testa">
        <span class="Dettaglio-icona">${o.icona || ic.file}</span>
        <div class="Dettaglio-titoli"><span class="Dettaglio-tipo">${esc(o.tipo)}</span><h2 id="dt-titolo">${esc(o.titolo)}</h2></div>
        <button type="button" class="Dettaglio-x" aria-label="Chiudi" title="Chiudi (Esc)">${ic.x}</button>
      </header>
      <div class="Dettaglio-corpo">
        <div class="Dettaglio-meta">
          <span class="dt-stato"></span>
          <span>${esc(generato)}</span>
        </div>
        ${o.nota || ""}

        <section class="Dettaglio-sez">
          <h3>Dati</h3>
          <dl class="Dettaglio-campi">${campiInGriglia(o.campi).map(([k, v, largo]) => `<div${largo ? ' class="is-largo"' : ""}><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>
        </section>

        <section class="Dettaglio-sez">
          <h3>PDF generato</h3>
          ${pdf ? `
          <div class="dt-file">
            <span class="dt-file-icona">${ic.file}<small>PDF</small></span>
            <div class="dt-file-testi"><strong title="${esc(pdf.nome)}">${esc(pdf.nome)}</strong>
              <span class="text-small text-muted">${[pdf.pagine ? `${pdf.pagine} ${pdf.pagine === 1 ? "pagina" : "pagine"}` : "", pdf.dimensione ? fmtKB(pdf.dimensione) : "", "Google Drive"].filter(Boolean).join(" · ")}</span></div>
            <div class="dt-file-azioni">
              ${pdf.driveId ? `<button type="button" class="btn btn-sm dt-scarica">${icons.download}<span>Scarica</span></button>` : ""}
              ${pdf.url ? `<a class="btn btn-sm" href="${esc(pdf.url)}" target="_blank" rel="noopener">${ic.esterno}<span>Apri su Drive</span></a>` : ""}
            </div>
          </div>` : `<div class="dt-senza-pdf"></div>`}
        </section>

        ${o.allegati ? `
        <section class="Dettaglio-sez">
          <h3>${esc(o.allegati.titolo)} <span class="Counter">${voci.length}</span>
            ${o.cartella?.url ? `<a class="dt-cartella" href="${esc(o.cartella.url)}" target="_blank" rel="noopener">${ic.drive}<span>Cartella su Drive</span></a>` : ""}</h3>
          ${voci.length ? `<div class="dt-ricevute">${voci.map((v, i) => `
            <${v.url ? `a href="${esc(v.url)}" target="_blank" rel="noopener"` : "div"} class="dt-ricevuta" data-i="${i}">
              <span class="dt-thumb">${v.tipo === "application/pdf" || /\.pdf$/i.test(v.nome) ? `${ic.file}<small>PDF</small>` : ic.image}</span>
              <span class="dt-ric-testi"><strong>${esc(v.descr || "—")}</strong><span class="text-small text-muted text-truncate" title="${esc(v.nome)}">${esc(v.nome)}</span></span>
              <span class="dt-importo">${esc(v.importo)}</span>
            </${v.url ? "a" : "div"}>`).join("")}
            ${o.allegati.totale ? `<div class="dt-totale"><span>Totale altre spese</span><strong>${esc(o.allegati.totale)}</strong></div>` : ""}
          </div>
          ${voci.some((v) => v.driveId) ? "" : `<p class="dt-nota">${ic.drive}Le ricevute non sono salvate su Drive: qui restano descrizione e importo.</p>`}`
          : `<p class="dt-nota">Nessuna ricevuta allegata.</p>`}
        </section>` : ""}
      </div>
      <footer class="Dettaglio-piede">
        ${o.riepilogo ? `<button type="button" class="btn dt-copia-testo">${ic.copy}<span>Copia riepilogo</span></button>` : ""}
        ${o.copia ? `<a class="btn btn-primary dt-nuova" href="${esc(o.copia.href)}">${ic.copy}<span>${esc(o.copia.label)}</span></a>` : ""}
        <span class="spacer"></span>
        ${o.elimina ? `<button type="button" class="btn btn-danger dt-elimina" title="Elimina dallo storico">${ic.trash}<span>Elimina</span></button>` : ""}
      </footer>
    </div>`;
  document.body.appendChild(dlg);

  const url = [];
  const chiudi = () => { if (dlg.open) dlg.close(); };
  dlg.addEventListener("close", () => {
    url.forEach((u) => URL.revokeObjectURL(u));
    if (dlg._sostituito) return; // al suo posto c'è già il dettaglio nuovo
    document.documentElement.classList.remove("dettaglio-aperto");
    dlg.remove();
    dlg._fatto?.(); // toglie il passo di cronologia del popup (se lo ha chiuso Indietro, è già tolto)
  });
  dlg.querySelector(".Dettaglio-x").addEventListener("click", chiudi);
  // Stato: menu modificabile come nello storico (salva subito), oppure etichetta fissa
  const boxStato = dlg.querySelector(".dt-stato");
  const disegnaStato = () => {
    const st = o.stato;
    boxStato.innerHTML = !st ? "" : st.voce ? htmlStato(st.coll, st.voce) + '<span class="dt-punto">·</span>'
      : `<span class="Label Label--${st.cls}">${esc(st.label)}</span>${st.quando ? `<span>${esc(st.quando)}</span><span class="dt-punto">·</span>` : ""}`;
  };
  disegnaStato();
  boxStato.addEventListener("change", async (e) => {
    const sel = e.target.closest(".pr-stato");
    if (!sel || !o.stato?.voce) return;
    const prima = await cambiaStato(o.store, o.stato.coll, o.stato.voce, sel.value, disegnaStato);
    if (prima) o.stato.onStato?.(prima);
  });
  // si chiude con la X in alto, con Esc o cliccando fuori
  dlg.querySelector(".dt-nuova")?.addEventListener("click", chiudi);
  // Elimina subito (con "Annulla" nell'avviso) e chiude il dettaglio
  dlg.querySelector(".dt-elimina")?.addEventListener("click", async (e) => {
    e.currentTarget.disabled = true;
    if (await o.elimina()) chiudi(); else e.currentTarget.disabled = false;
  });
  // clic fuori dalla finestra (solo su computer: su telefono occupa tutto lo schermo)
  dlg.addEventListener("click", (e) => { if (e.target === dlg) chiudi(); });

  dlg.querySelector(".dt-copia-testo")?.addEventListener("click", async (e) => {
    const b = e.currentTarget;
    try {
      await navigator.clipboard.writeText(o.riepilogo);
      b.innerHTML = `${ic.check}<span>Copiato</span>`;
      setTimeout(() => { b.innerHTML = `${ic.copy}<span>Copia riepilogo</span>`; }, 1800);
    } catch { flash("Non riesco a copiare il riepilogo.", "error"); }
  });

  // Scarica il PDF da Drive (se serve chiede l'accesso: siamo dentro un clic)
  dlg.querySelector(".dt-scarica")?.addEventListener("click", async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const t = await tokenOCollega(o.store);
      const blob = await scaricaFile(t, pdf.driveId);
      const u = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      url.push(u);
      const a = document.createElement("a");
      a.href = u; a.download = pdf.nome; document.body.appendChild(a); a.click(); a.remove();
    } catch (err) {
      console.error(err);
      if (err instanceof DriveScaduto) { o.store.dimenticaDrive?.(); flash("L'accesso a Drive è scaduto: riprova.", "warn"); }
      else if (err?.code !== "auth/popup-closed-by-user") flash("Non riesco a scaricare il PDF: " + (err.code || err.message), "error");
    } finally { b.disabled = false; }
  });

  if (!pdf) o.senzaPdf?.(dlg.querySelector(".dt-senza-pdf"));

  // Anteprime delle ricevute (immagini) lette da Drive, solo se l'accesso è già attivo
  const t = driveDisponibile(o.store) && tokenDrive(o.store);
  if (t) voci.forEach(async (v, i) => {
    if (!v.driveId || v.tipo === "application/pdf") return;
    try {
      const u = URL.createObjectURL(await scaricaFile(t, v.driveId));
      url.push(u);
      const box = dlg.querySelector(`.dt-ricevuta[data-i="${i}"] .dt-thumb`);
      if (box) box.innerHTML = `<img src="${u}" alt="">`;
    } catch { /* resta l'icona */ }
  });

  // arrivati da un link #/…?vedi=id (scheda nuova, vecchi segnalibri): tolto il parametro, così un ricaricamento non lo riapre
  if (!fatto && /[?&]vedi=/.test(location.hash)) history.replaceState(history.state, "", location.hash.replace(/[?&]vedi=[^&]*/, "").replace(/^([^?]*)&/, "$1?"));
  dlg.showModal();
  // Indietro (tasto o gesto) chiude il popup e lascia la pagina com'è (core/navigazione.js)
  dlg._fatto = fatto || registraPopup(() => document.querySelector("dialog.Dettaglio[open]")?.close());
  document.documentElement.classList.add("dettaglio-aperto");
  dlg.querySelector(".Dettaglio-corpo").scrollTop = 0;
  dlg.querySelector(".Dettaglio-x").focus();
  return dlg;
}
