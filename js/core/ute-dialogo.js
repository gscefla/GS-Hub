// Finestra "Report UTE" del Timesheet: scelta del periodo, anteprima delle righe, file .xls scaricato e salvato su Drive
// in "GS Hub/Timesheet/UTE". Stesso stile del dettaglio delle pratiche (su telefono a tutto schermo).

import { registraPopup } from "./navigazione.js";
import { esc, flash, icons, nuovoId } from "./ui.js";
import { ic, driveDisponibile, salvaSuDrive } from "./dettaglio.js";
import { DriveScaduto, DrivePermesso, MSG_PERMESSO } from "./drive.js";
import { creaUte, righeUte, nomeFileUte, PERCORSO_UTE } from "./ute.js";
import { nomeModuli } from "./profilo.js";

const COLLEZIONE = "presenze";
const COLL_UTE = "ute";         // report generati { da, a, creato, nome }: li legge la chiusura del mese (core/chiusura.js)
const ULTIMO = "gs:ute-ultimo"; // ultimo giorno esportato (AAAA-MM-GG), per proporre il periodo successivo
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const TIPO_XLS = "application/vnd.ms-excel";
export const ICONA_UTE = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v12.5A1.75 1.75 0 0 1 14.25 16H1.75A1.75 1.75 0 0 1 0 14.25ZM6.5 6.5v8h7.75a.25.25 0 0 0 .25-.25V6.5Zm8-1.5V1.75a.25.25 0 0 0-.25-.25H6.5V5Zm-13 1.5v7.75c0 .138.112.25.25.25H5v-8ZM5 5V1.5H1.75a.25.25 0 0 0-.25.25V5Z"/></svg>';

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const giorno = (k) => new Date(k + "T12:00");
const fmtOre = (n) => Number(n || 0).toLocaleString("it-IT", { maximumFractionDigits: 2 });
const dataBreve = (k) => giorno(k).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" });
const dataNum = (k) => giorno(k).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
const piuUno = (k) => { const d = giorno(k); d.setDate(d.getDate() + 1); return iso(d); };

/** Periodo proposto: dal giorno dopo l'ultimo UTE (se recente), altrimenti dal primo del mese guardato; fino a oggi o a fine mese. */
function periodoProposto(anno, mese) {
  const oggi = iso(new Date());
  const inizioMese = `${anno}-${pad(mese + 1)}-01`;
  const fineMese = iso(new Date(anno, mese + 1, 0));
  let ultimo = null;
  try { ultimo = localStorage.getItem(ULTIMO); } catch {}
  const a = fineMese > oggi && inizioMese <= oggi ? oggi : fineMese;
  if (ultimo && /^\d{4}-\d{2}-\d{2}$/.test(ultimo) && ultimo < a && (giorno(a) - giorno(ultimo)) / 864e5 <= 62) return { da: piuUno(ultimo), a, ultimo };
  return { da: inizioMese, a, ultimo };
}

/**
 * Apre la finestra. o: { store, profilo, anno, mese (0-11, il mese guardato nel Timesheet), festivita(anno), isWeekend(d) }
 */
export function apriUte(o) {
  const { store, profilo } = o;
  // o.da / o.a (dalla chiusura del mese in Dashboard): periodo già scelto, anche a cavallo di due mesi
  const fisso = /^\d{4}-\d{2}-\d{2}$/.test(o.da || "") && /^\d{4}-\d{2}-\d{2}$/.test(o.a || "") && o.da <= o.a;
  const p = fisso ? { ...periodoProposto(o.anno, o.mese), da: o.da, a: o.a } : periodoProposto(o.anno, o.mese);
  const nome = nomeModuli(profilo);
  const dlg = document.createElement("dialog");
  dlg.className = "Dettaglio Ute";
  dlg.setAttribute("aria-labelledby", "ute-titolo");
  const conDrive = driveDisponibile(store);
  const scorciatoie = [
    { id: "mese", label: `${MESI[o.mese]} ${o.anno}`, da: `${o.anno}-${pad(o.mese + 1)}-01`, a: iso(new Date(o.anno, o.mese + 1, 0)) },
  ];
  if (fisso && (o.da !== scorciatoie[0].da || o.a !== scorciatoie[0].a)) scorciatoie.unshift({ id: "chiusura", label: `Chiusura ${dataBreve(o.da)} → ${dataBreve(o.a)}`, da: o.da, a: o.a });
  if (p.ultimo) scorciatoie.unshift({ id: "dopo", label: `Dopo l'ultimo UTE (${dataBreve(p.ultimo)})`, da: piuUno(p.ultimo), a: iso(new Date()) });

  dlg.innerHTML = `
    <form class="Dettaglio-box" method="dialog">
      <header class="Dettaglio-testa">
        <span class="Dettaglio-icona ute-icona">${ICONA_UTE}</span>
        <div class="Dettaglio-titoli"><span class="Dettaglio-tipo">Timesheet</span><h2 id="ute-titolo">Report UTE</h2></div>
        <button type="button" class="Dettaglio-x" aria-label="Chiudi" title="Chiudi (Esc)">${ic.x}</button>
      </header>
      <div class="Dettaglio-corpo">
        <section class="ute-periodo">
          <h3 class="ute-h3">Periodo</h3>
          <div class="ute-date">
            <label class="ute-campo"><span>Dal</span><input class="form-control" type="date" name="da" value="${p.da}" required></label>
            <span class="ute-freccia" aria-hidden="true">→</span>
            <label class="ute-campo"><span>Al</span><input class="form-control" type="date" name="a" value="${p.a}" required></label>
          </div>
          <div class="ute-chip">${scorciatoie.map((s) => `<button type="button" class="ute-scelta" data-da="${s.da}" data-a="${s.a}">${esc(s.label)}</button>`).join("")}</div>
        </section>

        <div class="ute-stats" aria-live="polite"></div>
        <div class="ute-avvisi"></div>

        <section class="Dettaglio-sez">
          <h3>Righe del report <span class="Counter ute-n">0</span></h3>
          <div class="ute-righe"></div>
          <p class="dt-nota">${ic.file}<span>Solo i giorni lavorati (Ufficio, Smart working, Trasferta, Permesso): ferie, malattia e festivi restano fuori. Commessa in <strong>Progetto</strong>, note in <strong>DescrizioneProgetto</strong>, ore smart anche in <strong>ORE Smart working</strong>; gli altri campi come nel modello.</span></p>
        </section>

        <section class="Dettaglio-sez">
          <h3>File</h3>
          <div class="dt-file ute-file">
            <span class="dt-file-icona ute-xls">${ic.file}<small>XLS</small></span>
            <div class="dt-file-testi"><strong class="ute-nome"></strong>
              <span class="text-small text-muted ute-dove">${conDrive ? `Scaricato e salvato su Drive in GS Hub/${esc(PERCORSO_UTE)}` : "Scaricato sul dispositivo"}</span></div>
            <label class="ute-mese-file" hidden><span class="text-small text-muted">Mese nel nome</span><select class="form-control form-control-sm" name="meseFile"></select></label>
          </div>
          ${nome ? "" : `<p class="dt-nota ute-attenzione">${ic.alert}<span>Nel Profilo mancano nome e cognome: servono per la cella in alto e per il nome del file.</span></p>`}
          <div class="ute-esito"></div>
        </section>
      </div>
      <footer class="Dettaglio-piede">
        <span class="text-small text-muted ute-piede-testo"></span>
        <span class="spacer"></span>
        <button type="submit" class="btn btn-primary ute-genera">${icons.download}<span>Genera UTE</span></button>
      </footer>
    </form>`;
  document.body.appendChild(dlg);

  const $ = (s) => dlg.querySelector(s);
  const inDa = $('[name="da"]'), inA = $('[name="a"]'), selMese = $('[name="meseFile"]');
  let righe = [], conteggio = 0;
  const chiudi = () => { if (dlg.open) dlg.close(); };
  dlg.addEventListener("close", () => { document.documentElement.classList.remove("dettaglio-aperto"); dlg.remove(); fatto(); });
  $(".Dettaglio-x").addEventListener("click", chiudi);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) chiudi(); });

  // Mesi toccati dal periodo: se sono più di uno si sceglie quale va nel nome del file (proposto: quello dell'ultimo giorno)
  function aggiornaMesi() {
    const da = inDa.value, a = inA.value;
    const mesi = [];
    if (da && a && da <= a) for (let d = new Date(+da.slice(0, 4), +da.slice(5, 7) - 1, 1); iso(d) <= a; d.setMonth(d.getMonth() + 1)) mesi.push([d.getFullYear(), d.getMonth() + 1]);
    const prima = selMese.value;
    selMese.innerHTML = mesi.map(([y, m]) => `<option value="${y}-${m}">${MESI[m - 1]} ${y}</option>`).join("");
    if (mesi.some(([y, m]) => `${y}-${m}` === prima)) selMese.value = prima;
    else if (mesi.length) selMese.value = mesi.at(-1).join("-");
    $(".ute-mese-file").hidden = mesi.length < 2;
    nomeFile();
  }
  const nomeFile = () => {
    const [y, m] = (selMese.value || inA.value.slice(0, 4) + "-" + +inA.value.slice(5, 7)).split("-").map(Number);
    const n = nomeFileUte(y, m, profilo?.cognome, profilo?.nome);
    $(".ute-nome").textContent = n;
    return n;
  };

  async function aggiorna() {
    const da = inDa.value, a = inA.value;
    const mio = ++conteggio;
    dlg.querySelectorAll(".ute-scelta").forEach((b) => b.classList.toggle("is-attiva", b.dataset.da === da && b.dataset.a === a));
    aggiornaMesi();
    if (!da || !a || da > a) {
      righe = [];
      $(".ute-stats").innerHTML = "";
      $(".ute-avvisi").innerHTML = `<p class="dt-nota ute-attenzione">${ic.alert}<span>La data di fine viene prima di quella di inizio.</span></p>`;
      return disegna([]);
    }
    let lista;
    try { lista = await store.listRange(COLLEZIONE, "data", da, a); }
    catch (e) { console.error(e); flash("Non riesco a leggere il Timesheet: " + (e.code || e.message), "error"); return; }
    if (mio !== conteggio) return; // nel frattempo sono cambiate le date
    const rec = Object.fromEntries(lista.map((r) => [r.data, r]));
    righe = righeUte(rec, da, a);
    // Fuori dal report e giorni feriali vuoti (da compilare prima di mandarlo)
    const fuori = { ferie: 0, malattia: 0, festivo: 0 };
    const vuoti = [], senzaCommessa = righe.filter((r) => !r.commessa.trim()).map((r) => r.data);
    const oggi = iso(new Date());
    for (let d = giorno(da); iso(d) <= a; d.setDate(d.getDate() + 1)) {
      const k = iso(d), r = rec[k];
      if (r && fuori[r.tipo] !== undefined) fuori[r.tipo]++;
      else if (!o.isWeekend(d) && !o.festivita(d.getFullYear())[k] && k <= oggi && !(r && Number(r.ore) > 0)) vuoti.push(k);
    }
    const ore = righe.reduce((s, r) => s + r.ore, 0), smart = righe.filter((r) => r.smart);
    $(".ute-stats").innerHTML = `
      <div><strong>${righe.length}</strong><span>giorni lavorati</span></div>
      <div><strong>${fmtOre(ore)}</strong><span>ore</span></div>
      <div><strong>${fmtOre(smart.reduce((s, r) => s + r.ore, 0))}</strong><span>ore smart (${smart.length} ${smart.length === 1 ? "giorno" : "giorni"})</span></div>
      <div><strong>${fuori.ferie + fuori.malattia + fuori.festivo}</strong><span>esclusi${fuori.ferie || fuori.malattia || fuori.festivo ? `: ${[fuori.ferie && `${fuori.ferie} ferie`, fuori.malattia && `${fuori.malattia} malattia`, fuori.festivo && `${fuori.festivo} festivi`].filter(Boolean).join(", ")}` : ""}</span></div>`;
    const avv = [];
    if (vuoti.length) avv.push(`<strong>${vuoti.length === 1 ? "1 giorno feriale senza ore" : vuoti.length + " giorni feriali senza ore"}</strong>: ${vuoti.slice(0, 6).map(dataBreve).join(", ")}${vuoti.length > 6 ? "…" : ""}`);
    if (senzaCommessa.length) avv.push(`<strong>${senzaCommessa.length === 1 ? "1 giorno senza commessa" : senzaCommessa.length + " giorni senza commessa"}</strong> (Progetto vuoto): ${senzaCommessa.slice(0, 6).map(dataBreve).join(", ")}${senzaCommessa.length > 6 ? "…" : ""}`);
    $(".ute-avvisi").innerHTML = avv.map((t) => `<p class="dt-nota ute-attenzione">${ic.alert}<span>${t}</span></p>`).join("");
    disegna(righe);
  }

  function disegna(rr) {
    $(".ute-n").textContent = rr.length;
    $(".ute-genera").disabled = !rr.length;
    $(".ute-piede-testo").textContent = rr.length ? `${rr.length} ${rr.length === 1 ? "riga" : "righe"} · ${fmtOre(rr.reduce((s, r) => s + r.ore, 0))} ore` : "Nessun giorno lavorato nel periodo";
    $(".ute-righe").innerHTML = rr.length ? `
      <table class="ute-tabella">
        <thead><tr><th>Data</th><th class="num">Ore</th><th>Progetto</th><th class="ute-col-descr">Descrizione progetto</th><th class="num">Smart</th></tr></thead>
        <tbody>${rr.map((r) => `<tr>
          <td class="ute-data">${esc(dataBreve(r.data))}</td>
          <td class="num">${fmtOre(r.ore)}</td>
          <td class="ute-prog">${r.commessa ? esc(r.commessa) : '<span class="text-muted">—</span>'}${r.note ? `<span class="ute-nota-m">${esc(r.note)}</span>` : ""}</td>
          <td class="ute-col-descr">${r.note ? esc(r.note) : ""}</td>
          <td class="num">${r.smart ? fmtOre(r.ore) : ""}</td></tr>`).join("")}</tbody>
      </table>` : `<div class="dt-senza-pdf"><p class="dt-nota">Nessun giorno lavorato con ore nel periodo scelto.</p></div>`;
  }

  inDa.addEventListener("change", aggiorna);
  inA.addEventListener("change", aggiorna);
  selMese.addEventListener("change", nomeFile);
  dlg.querySelector(".ute-chip").addEventListener("click", (e) => {
    const b = e.target.closest(".ute-scelta");
    if (!b) return;
    inDa.value = b.dataset.da; inA.value = b.dataset.a;
    aggiorna();
  });

  // Genera: scarica subito il file, poi lo salva su Drive (se serve chiede l'accesso: siamo dentro un clic)
  dlg.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!righe.length) return;
    const b = $(".ute-genera");
    if (conDrive) store.preparaDrive?.();
    b.disabled = true;
    const nomeF = nomeFile();
    let bytes;
    try { bytes = creaUte({ nome, righe }); }
    catch (err) { console.error(err); flash("Non riesco a creare il file: " + err.message, "error"); b.disabled = false; return; }
    const u = URL.createObjectURL(new Blob([bytes], { type: TIPO_XLS }));
    const a = document.createElement("a");
    a.href = u; a.download = nomeF; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    try { localStorage.setItem(ULTIMO, inA.value); } catch {}
    // si ricorda nel database, per la chiusura del mese in Dashboard (core/chiusura.js)
    store.set(COLL_UTE, nuovoId(), { da: inDa.value, a: inA.value, creato: Date.now(), nome: nomeF }).catch((err) => console.warn("UTE non registrato", err));
    const esito = $(".ute-esito");
    const ok = (testo, link) => `<div class="dt-drive"><span class="dt-drive-testo dt-ok">${ic.check}${esc(testo)}</span>${link || ""}</div>`;
    if (!conDrive) { esito.innerHTML = ok("File scaricato"); b.disabled = false; return; }
    esito.innerHTML = `<div class="dt-drive"><span class="dt-drive-testo dt-ok">${ic.check}File scaricato</span><span class="dt-drive-testo"><span class="dt-giro"></span>Salvataggio su Drive…</span></div>`;
    try {
      if (!store.driveTokenSalvato?.() && !(await store.attendiDrive?.())) await store.collegaDrive();
      const res = await salvaSuDrive(store, { sezione: PERCORSO_UTE, file: [{ nome: nomeF, bytes, tipo: TIPO_XLS }] });
      const f = res.file[0];
      esito.innerHTML = ok("Scaricato e salvato su Drive", f?.url ? `<a class="dt-drive-link text-small" href="${esc(f.url)}" target="_blank" rel="noopener">${ic.drive}<span>Apri su Drive</span></a>` : "");
      flash(`${nomeF} salvato su Drive`, "success");
    } catch (err) {
      console.error(err);
      let msg = "Non salvato su Drive: " + (err.code || err.message);
      if (err instanceof DrivePermesso) { store.dimenticaDrive?.(); msg = `Non salvato su Drive: ${MSG_PERMESSO}.`; }
      else if (err instanceof DriveScaduto) { store.dimenticaDrive?.(); msg = "L'accesso a Drive è scaduto: il file è scaricato, premi di nuovo Genera per salvarlo su Drive."; }
      else if (err?.code === "auth/popup-closed-by-user") msg = "Drive non collegato: il file è solo scaricato.";
      esito.innerHTML = `<div class="dt-drive"><span class="dt-drive-testo dt-ok">${ic.check}File scaricato</span><span class="dt-drive-testo dt-avviso">${ic.alert}${esc(msg)}</span></div>`;
    } finally { b.disabled = false; }
  });

  dlg.showModal();
  const fatto = registraPopup(() => dlg.open && dlg.close()); // Indietro chiude la finestra (core/navigazione.js)
  document.documentElement.classList.add("dettaglio-aperto");
  aggiorna();
  return dlg;
}
