// Finestra "Ripristina un backup" (Impostazioni → Backup, dal 1.36.0).
// 1) si sceglie un backup tra quelli su Drive (o un file .json dal dispositivo);
// 2) anteprima: data, account e quanti elementi ci sono nel backup e adesso, con l'avviso che i dati attuali si sostituiscono;
// 3) conferma: prima (se si vuole) un backup dei dati attuali, poi il ripristino e la pagina si ricarica.

import { registraPopup } from "./navigazione.js";
import { esc, flash } from "./ui.js";
import { ic } from "./dettaglio.js";
import { elencoBackup, scaricaBackup, leggiBackup, confronto, ripristina, eseguiBackup, impostazioni, ottieniToken,
  messaggioErrore, quandoBackup, fmtPeso, ICONA_BACKUP } from "./backup.js";

export const RIPRISTINATO = "gs:ripristinato";

export function apriRipristino({ store, profilo }) {
  // il clic che apre la finestra serve anche per rinnovare l'accesso a Drive (popup di Google)
  let token = store.driveCollegato?.() ? ottieniToken(store) : null;
  token?.catch(() => {});

  const dlg = document.createElement("dialog");
  dlg.className = "Dettaglio Ripristino";
  dlg.setAttribute("aria-labelledby", "rip-titolo");
  dlg.innerHTML = `
    <form class="Dettaglio-box" method="dialog">
      <header class="Dettaglio-testa">
        <span class="Dettaglio-icona">${ICONA_BACKUP}</span>
        <div class="Dettaglio-titoli"><span class="Dettaglio-tipo">Backup</span><h2 id="rip-titolo">Ripristina un backup</h2></div>
        <button type="button" class="Dettaglio-x" aria-label="Chiudi" title="Chiudi (Esc)">${ic.x}</button>
      </header>
      <div class="Dettaglio-corpo"></div>
      <footer class="Dettaglio-piede"></footer>
    </form>`;
  document.body.appendChild(dlg);
  const $ = (s) => dlg.querySelector(s);
  const corpo = $(".Dettaglio-corpo"), piede = $(".Dettaglio-piede");
  let occupato = false;
  const chiudi = () => { if (!occupato && dlg.open) dlg.close(); };
  dlg.addEventListener("cancel", (e) => { if (occupato) e.preventDefault(); });
  dlg.addEventListener("close", () => { document.documentElement.classList.remove("dettaglio-aperto"); dlg.remove(); fatto(); });
  $(".Dettaglio-x").addEventListener("click", chiudi);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) chiudi(); });

  /* --- Passo 1: scelta --- */
  async function scelta() {
    corpo.innerHTML = `
      <section class="Dettaglio-sez rip-sez">
        <h3>Backup su Google Drive</h3>
        <div class="rip-elenco"><div class="rip-vuoto"><span class="dt-giro"></span> Cerco i backup nella cartella GS Hub/Backup…</div></div>
      </section>
      <section class="Dettaglio-sez">
        <h3>Da un file</h3>
        <label class="rip-file btn">${ic.file}<span>Scegli un file .json dal dispositivo</span><input type="file" accept=".json,application/json" hidden></label>
      </section>`;
    piede.innerHTML = `<span class="spacer"></span><button type="button" class="btn rip-annulla">Annulla</button>`;
    piede.querySelector(".rip-annulla").addEventListener("click", chiudi);
    corpo.querySelector('input[type="file"]').addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try { anteprima(leggiBackup(await f.text()), { nome: f.name }); }
      catch (err) { flash(err.message, "error", 7000); }
    });
    const elenco = corpo.querySelector(".rip-elenco");
    const collega = (msg) => {
      elenco.innerHTML = `<div class="rip-vuoto"><span>${esc(msg)}</span><button type="button" class="btn btn-sm rip-collega">${ic.drive} ${store.driveCollegato() ? "Rinnova l'accesso" : "Collega Drive"}</button></div>`;
      elenco.querySelector(".rip-collega").addEventListener("click", () => { token = ottieniToken(store); token.catch(() => {}); carica(); });
    };
    async function carica() {
      if (!token) return collega("Collega Google Drive per vedere i backup salvati.");
      elenco.innerHTML = `<div class="rip-vuoto"><span class="dt-giro"></span> Cerco i backup nella cartella GS Hub/Backup…</div>`;
      try {
        const t = await token;
        const lista = await elencoBackup(t);
        if (!lista.length) { elenco.innerHTML = `<div class="rip-vuoto">Nessun backup su Drive per ora.</div>`; return; }
        elenco.innerHTML = lista.map((x, i) => `
          <button type="button" class="rip-voce" data-id="${esc(x.id)}">
            <span class="rip-voce-testi"><strong>${esc(quandoBackup(Date.parse(x.createdTime)))}</strong>
              <span class="text-small text-muted">${esc(x.name)} · ${fmtPeso(Number(x.size) || 0)}</span></span>
            ${i === 0 ? '<span class="Label Label--success">Più recente</span>' : ""}
            <span class="rip-voce-vai">Scegli</span>
          </button>`).join("");
        elenco.onclick = async (e) => {
          const b = e.target.closest(".rip-voce");
          if (!b || occupato) return;
          b.classList.add("is-carica");
          try { anteprima(await scaricaBackup(await token, b.dataset.id), lista.find((x) => x.id === b.dataset.id)); }
          catch (err) { flash("Backup non letto: " + messaggioErrore(store, err), "error", 7000); }
          finally { b.classList.remove("is-carica"); }
        };
      } catch (err) {
        token = null;
        collega(messaggioErrore(store, err));
      }
    }
    carica();
  }

  /* --- Passo 2: anteprima e conferma --- */
  async function anteprima(backup, origine) {
    const altro = backup.uid && store.user?.uid && backup.uid !== store.user.uid;
    corpo.innerHTML = `
      <div class="Dettaglio-meta rip-meta">
        <strong>Backup del ${esc(quandoBackup(Date.parse(backup.creato)))}</strong>
        <span class="dt-punto">·</span><span>${esc(backup.account || "account sconosciuto")}</span>
        <span class="dt-punto">·</span><span>GS Hub v${esc(backup.versione || "?")}</span>
      </div>
      ${origine?.name || origine?.nome ? `<div class="text-small text-muted rip-nome">${esc(origine.name || origine.nome)}</div>` : ""}
      ${altro ? `<div class="flash flash-warn flash-inline rip-altro">${ic.alert} Questo backup è di un altro account (${esc(backup.account)}).</div>` : ""}
      <section class="Dettaglio-sez">
        <h3>Contenuto</h3>
        <div class="rip-tabella"><div class="rip-riga rip-intest"><span></span><span>Nel backup</span><span>Adesso</span></div>
          <div class="rip-righe"><div class="rip-vuoto"><span class="dt-giro"></span> Confronto con i dati attuali…</div></div></div>
        <p class="dt-nota">${ic.drive}<span>I file su Drive (PDF, ricevute, allegati) non sono nel backup: restano dove sono e i collegamenti tornano a funzionare.</span></p>
      </section>
      <div class="rip-avviso">${ic.alert}<div><strong>I dati attuali vengono sostituiti da quelli del backup.</strong>
        <span>Quello che hai aggiunto o cambiato dopo il ${esc(new Date(backup.creato).toLocaleDateString("it-IT", { day: "numeric", month: "long" }))} si perde.</span></div></div>
      <label class="pc-check rip-sicurezza"><input type="checkbox" checked ${store.driveCollegato?.() ? "" : "disabled"}>
        <span>Prima salva su Drive un backup dei dati attuali${store.driveCollegato?.() ? "" : " (serve Drive collegato)"}</span></label>
      <div class="rip-avanza" hidden><div class="rip-barra"><span></span></div><span class="text-small text-muted rip-avanza-testo"></span></div>`;
    piede.innerHTML = `<button type="button" class="btn rip-indietro">Indietro</button><span class="spacer"></span>
      <button type="button" class="btn btn-danger rip-vai" disabled>Ripristina</button>`;
    piede.querySelector(".rip-indietro").addEventListener("click", () => { if (!occupato) scelta(); });
    const vai = piede.querySelector(".rip-vai");
    try {
      const righe = await confronto(store, backup);
      corpo.querySelector(".rip-righe").innerHTML = righe.map((r) => `
        <div class="rip-riga ${r.adesso != null && r.adesso !== r.backup ? "is-diverso" : ""}"><span>${esc(r.label)}</span>
          <span>${r.backup}</span><span>${r.adesso ?? "–"}</span></div>`).join("");
    } catch { corpo.querySelector(".rip-righe").innerHTML = ""; }
    vai.disabled = false;
    vai.addEventListener("click", async () => {
      const sicurezza = corpo.querySelector(".rip-sicurezza input");
      const prima = sicurezza.checked && !sicurezza.disabled ? ottieniToken(store) : null;   // dentro il clic: può aprire il popup
      occupato = true;
      vai.disabled = true; piede.querySelector(".rip-indietro").disabled = true; sicurezza.disabled = true;
      const av = corpo.querySelector(".rip-avanza"), testo = corpo.querySelector(".rip-avanza-testo"), barra = corpo.querySelector(".rip-barra span");
      av.hidden = false;
      try {
        if (prima) {
          testo.textContent = "Salvo un backup dei dati attuali…";
          await eseguiBackup(store, await prima, impostazioni(profilo), { nota: "prima-del-ripristino" });
        }
        testo.textContent = "Ripristino…";
        const n = await ripristina(store, backup, (f, tot) => { barra.style.width = `${tot ? (f / tot) * 100 : 100}%`; testo.textContent = `Ripristino… ${f} di ${tot}`; });
        sessionStorage.setItem(RIPRISTINATO, JSON.stringify({ creato: backup.creato, n }));
        testo.textContent = "Fatto. Ricarico l'app…";
        setTimeout(() => location.reload(), 600);
      } catch (err) {
        console.error(err);
        occupato = false;
        flash((prima && !barra.style.width ? "Backup di sicurezza non riuscito, ripristino annullato: " : "Ripristino non riuscito: ") + messaggioErrore(store, err), "error", 9000);
        av.hidden = true; vai.disabled = false; piede.querySelector(".rip-indietro").disabled = false; sicurezza.disabled = !store.driveCollegato?.();
      }
    });
  }

  scelta();
  dlg.showModal();
  const fatto = registraPopup(() => { if (!occupato && dlg.open) dlg.close(); });
  document.documentElement.classList.add("dettaglio-aperto");
  return dlg;
}
