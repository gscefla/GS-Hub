// Modulo Impostazioni (dal 1.38.0, prima nel Profilo): orario, aspetto, chiusura del mese, Google Drive e backup.
// Ogni riquadro si salva da solo a ogni modifica. #/impostazioni?sezione=<id> porta al riquadro e lo evidenzia.

import { h, esc, flash, titoloPagina } from "../core/ui.js";
import { statoDrive, iconaDrive } from "../core/stato-sync.js";
import { onDrive, cartellaPrincipale } from "../core/drive.js";
import { impostazioni, CONTROLLI, descriviPeriodo } from "../core/chiusura.js";
import { parametri } from "../core/navigazione.js";
import { impostazioni as impBackup, statoBackup, onBackup, backupOra, salvaImpostazioni, messaggioErrore, copertura,
  quandoBackup, fmtPeso, giorniDa, caricaStato, SCELTE_FREQUENZA, SCELTE_COPIE, ICONA_BACKUP } from "../core/backup.js";
import { apriRipristino } from "../core/backup-dialogo.js";
import { COLL_PROFILO, ID_PROFILO, oreStandard } from "../core/profilo.js";

const iconaIngranaggio = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 0a8.2 8.2 0 0 1 .701.031C9.444.095 9.99.645 10.16 1.29l.288 1.107c.018.066.079.158.212.224.231.114.454.243.668.386.123.082.233.09.299.071l1.103-.303c.644-.176 1.392.021 1.82.63.27.385.506.792.704 1.218.315.675.111 1.422-.364 1.891l-.814.806c-.049.048-.098.147-.088.294.016.257.016.515 0 .772-.01.147.038.246.088.294l.814.806c.475.469.679 1.216.364 1.891a7.977 7.977 0 0 1-.704 1.217c-.428.61-1.176.807-1.82.63l-1.102-.302c-.067-.019-.177-.011-.3.071a5.909 5.909 0 0 1-.668.386c-.133.066-.194.158-.211.224l-.29 1.106c-.168.646-.715 1.196-1.458 1.26a8.006 8.006 0 0 1-1.402 0c-.743-.064-1.289-.614-1.458-1.26l-.289-1.106c-.018-.066-.079-.158-.212-.224a5.738 5.738 0 0 1-.668-.386c-.123-.082-.233-.09-.299-.071l-1.103.303c-.644.176-1.392-.021-1.82-.63a8.12 8.12 0 0 1-.704-1.218c-.315-.675-.111-1.422.363-1.891l.815-.806c.05-.048.098-.147.088-.294a6.214 6.214 0 0 1 0-.772c.01-.147-.038-.246-.088-.294l-.815-.806C.635 6.045.431 5.298.746 4.623a7.92 7.92 0 0 1 .704-1.217c.428-.61 1.176-.807 1.82-.63l1.102.302c.067.019.177.011.3-.071.214-.143.437-.272.668-.386.133-.066.194-.158.211-.224l.29-1.106C6.009.645 6.556.095 7.299.03 7.53.01 7.764 0 8 0Zm-.571 1.525c-.036.003-.108.036-.137.146l-.289 1.105c-.147.561-.549.967-.998 1.189-.173.086-.34.183-.5.29-.417.278-.97.423-1.529.27l-1.103-.303c-.109-.03-.175.016-.195.045-.22.312-.412.644-.573.99-.014.031-.021.11.059.19l.815.806c.411.406.562.957.53 1.456a4.709 4.709 0 0 0 0 .582c.032.499-.119 1.05-.53 1.456l-.815.806c-.081.08-.073.159-.059.19.162.346.353.677.573.989.02.03.085.076.195.046l1.102-.303c.56-.153 1.113-.008 1.53.27.161.107.328.204.501.29.447.222.85.629.997 1.189l.289 1.105c.029.109.101.143.137.146a6.6 6.6 0 0 0 1.142 0c.036-.003.108-.036.137-.146l.289-1.105c.147-.561.549-.967.998-1.189.173-.086.34-.183.5-.29.417-.278.97-.423 1.529-.27l1.103.303c.109.029.175-.016.195-.045.22-.313.411-.644.573-.99.014-.031.021-.11-.059-.19l-.815-.806c-.411-.406-.562-.957-.53-1.456a4.709 4.709 0 0 0 0-.582c-.032-.499.119-1.05.53-1.456l.815-.806c.081-.08.073-.159.059-.19a6.464 6.464 0 0 0-.573-.989c-.02-.03-.085-.076-.195-.046l-1.102.303c-.56.153-1.113.008-1.53-.27a4.44 4.44 0 0 0-.501-.29c-.447-.222-.85-.629-.997-1.189l-.289-1.105c-.029-.11-.101-.143-.137-.146a6.6 6.6 0 0 0-1.142 0ZM11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9.5 8a1.5 1.5 0 1 0-3.001.001A1.5 1.5 0 0 0 9.5 8Z"/></svg>';

// Riquadri della pagina, anche come voci della ricerca (Ctrl+K)
const SEZIONI = [
  ["orario", "Orario"], ["aspetto", "Aspetto"], ["chiusura", "Chiusura del mese"], ["drive", "Google Drive"], ["backup", "Backup dei dati"],
];

export default {
  id: "impostazioni",
  title: "Impostazioni",
  icon: iconaIngranaggio,
  sottopagine: SEZIONI.map(([id, titolo]) => ({ titolo, href: `#/impostazioni?sezione=${id}`, icona: iconaIngranaggio })),

  async render(root, { store, user, profilo, aggiornaProfilo, params }) {
    const conDrive = typeof store.collegaDrive === "function";
    root.appendChild(h(`
      <div class="stack pagina-stretta impostazioni">
        ${titoloPagina("Impostazioni", iconaIngranaggio)}
        <div class="riquadro" data-sezione="orario">
          <div><strong>Orario</strong><div class="text-small text-muted">Ore standard di una giornata: servono per le ore previste e il saldo nel Timesheet.</div></div>
          <label class="imp-ore"><input class="form-control" id="i-ore" type="number" step="0.25" min="0.25" max="24" inputmode="decimal"
            value="${esc(oreStandard(profilo))}" aria-label="Ore standard giornaliere"><span class="text-muted">ore al giorno</span></label>
        </div>
        <div class="riquadro" data-sezione="aspetto">
          <div><strong>Aspetto</strong><div class="text-small text-muted">Tema scuro o chiaro. Vale su questo dispositivo.</div></div>
          <select class="form-control" id="i-tema" style="width:auto" aria-label="Tema">
            <option value="dark">Dark</option>
            <option value="light" ${localStorage.getItem("gs:tema") === "light" ? "selected" : ""}>Light</option>
          </select>
        </div>
        <div class="riquadro profilo-chiusura" id="p-chiusura" data-sezione="chiusura"></div>
        ${conDrive ? `<div class="riquadro" id="p-drive" data-sezione="drive"></div>
          <div class="riquadro profilo-chiusura profilo-backup" id="p-backup" data-sezione="backup"></div>` : ""}
      </div>`));

    // Orario: le ore standard si salvano da sole (update, non tocca gli altri dati del profilo)
    const campoOre = root.querySelector("#i-ore");
    campoOre.addEventListener("change", async () => {
      const ore = Number(String(campoOre.value).replace(",", "."));
      if (!(ore > 0 && ore <= 24)) {
        flash("Le ore standard devono essere un numero tra 0 e 24.", "error");
        campoOre.value = oreStandard(profilo);
        return;
      }
      profilo = { ...profilo, oreGiornaliere: ore };
      aggiornaProfilo(profilo);
      try { await store.update(COLL_PROFILO, ID_PROFILO, { oreGiornaliere: ore }); flash("Orario salvato.", "success"); }
      catch (err) { console.error(err); flash("Impostazione non salvata: " + (err.code || err.message), "error", 6000); }
    });

    root.querySelector("#i-tema").addEventListener("change", (e) => {
      const light = e.target.value === "light";
      localStorage.setItem("gs:tema", light ? "light" : "dark");
      if (light) document.documentElement.dataset.tema = "light";
      else delete document.documentElement.dataset.tema;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = light ? "#f3f3f5" : "#0f1012"; });
    });

    // Chiusura del mese: quando compare in Dashboard e cosa controlla.
    const boxChiusura = root.querySelector("#p-chiusura");
    const disegnaChiusura = () => {
      const c = impostazioni(profilo);
      const opz = (val, scelte) => scelte.map(([v, t]) => `<option value="${v}" ${Number(val) === v ? "selected" : ""}>${t}</option>`).join("");
      boxChiusura.innerHTML = `
        <div class="pc-testa">
          <div><strong>Chiusura del mese</strong><div class="text-small text-muted">Promemoria in Dashboard per chiudere il mese: giorni compilati, report UTE, pratiche da inviare.</div></div>
          <label class="pc-interruttore"><input type="checkbox" id="pc-attiva" ${c.attiva ? "checked" : ""}><span>Mostra</span></label>
        </div>
        <div class="pc-corpo" ${c.attiva ? "" : "hidden"}>
          <div class="pc-quando">
            <div class="form-group"><label for="pc-giorno">Il mese si chiude</label>
              <select class="form-control" id="pc-giorno">${opz(c.giorno, [[0, "l'ultimo giorno del mese"], ...Array.from({ length: 30 }, (_, i) => [i + 1, `il ${i + 1} del mese`])])}</select></div>
            <div class="form-group"><label for="pc-da">Compare da</label>
              <select class="form-control" id="pc-da">${opz(c.giorniPrima, [[5, "5 giorni lavorativi prima"], [4, "4 giorni lavorativi prima"], [3, "3 giorni lavorativi prima"], [2, "2 giorni lavorativi prima"], [1, "l'ultimo giorno lavorativo"], [0, "il giorno dopo la chiusura"]])}</select></div>
            <div class="form-group"><label for="pc-a">Fino a</label>
              <select class="form-control" id="pc-a">${opz(c.finoAl, [1, 2, 3, 5, 7, 10, 15].map((g) => [g, g === 1 ? "1 giorno dopo la chiusura" : `${g} giorni dopo la chiusura`]))}</select></div>
          </div>
          <div class="pc-controlli" role="group" aria-label="Cosa controllare">
            ${CONTROLLI.map((k) => `<label class="pc-check"><input type="checkbox" data-controllo="${k.id}" ${c[k.id] ? "checked" : ""}><span>${esc(k.label)}</span></label>`).join("")}
          </div>
        </div>
        <div class="text-small text-muted pc-quando-testo">${esc(descriviPeriodo(c))}</div>`;
    };
    disegnaChiusura();
    boxChiusura.addEventListener("change", async () => {
      const chiusura = {
        attiva: boxChiusura.querySelector("#pc-attiva").checked,
        giorno: Number(boxChiusura.querySelector("#pc-giorno")?.value ?? impostazioni(profilo).giorno),
        giorniPrima: Number(boxChiusura.querySelector("#pc-da")?.value ?? impostazioni(profilo).giorniPrima),
        finoAl: Number(boxChiusura.querySelector("#pc-a")?.value ?? impostazioni(profilo).finoAl),
      };
      boxChiusura.querySelectorAll("[data-controllo]").forEach((x) => { chiusura[x.dataset.controllo] = x.checked; });
      profilo = { ...profilo, chiusura };
      aggiornaProfilo(profilo);
      disegnaChiusura();
      try { await store.update(COLL_PROFILO, ID_PROFILO, { chiusura }); flash("Chiusura del mese salvata.", "success"); }
      catch (err) { console.error(err); flash("Impostazione non salvata: " + (err.code || err.message), "error", 6000); }
    });

    // Google Drive: collega / scollega. Il riquadro si aggiorna da solo (caricamenti, scadenza dell'accesso).
    const boxDrive = root.querySelector("#p-drive");
    // la cartella si ricorda, così "Apri cartella" c'è anche quando l'accesso è da rinnovare
    let cartella = (() => { try { return JSON.parse(localStorage.getItem("gshub:drive-cartella")); } catch { return null; } })(), cercata = false;
    const ora = (t) => new Date(t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    const disegnaDrive = () => {
      const d = statoDrive();
      if (!boxDrive || !d) return;
      const n = d.file.length;
      const sub = n ? `Caricamento di ${n === 1 ? "1 file" : `${n} file`} in corso…`
        : d.collegato ? `${esc(user.email || "")} · ${d.scade ? `resta collegato: l'accesso si rinnova da solo dopo le ${ora(d.scade)}` : "resta collegato: l'accesso si rinnova da solo al prossimo salvataggio"}`
        : "PDF, ricevute e allegati si salvano nella cartella GS Hub del tuo Drive.";
      boxDrive.innerHTML = `
        <div class="profilo-drive-testo"><strong class="profilo-drive-tit">${iconaDrive(16)} Google Drive
          <span class="Label ${d.collegato ? "Label--success" : ""}">${d.collegato ? "Collegato" : "Non collegato"}</span></strong>
          <div class="text-small text-muted">${sub}</div></div>
        <div class="row">
          ${d.collegato && cartella ? `<a class="btn" href="${esc(cartella.webViewLink || `https://drive.google.com/drive/folders/${cartella.id}`)}" target="_blank" rel="noopener">Apri cartella</a>` : ""}
          ${d.collegato
            ? `<button class="btn" type="button" id="p-drive-scollega" ${n ? "disabled" : ""}>Scollega</button>`
            : `<button class="btn btn-primary" type="button" id="p-drive-collega">Collega Drive</button>`}
        </div>`;
      if (d.collegato && !cercata && store.driveTokenSalvato()) {
        cercata = true;
        cartellaPrincipale(store.driveTokenSalvato()).then((c) => {
          cartella = c;
          if (c) { localStorage.setItem("gshub:drive-cartella", JSON.stringify(c)); disegnaDrive(); }
        }).catch(() => {});
      }
      if (!d.collegato) { cartella = null; cercata = false; localStorage.removeItem("gshub:drive-cartella"); }
    };
    disegnaDrive();
    const smettiDrive = onDrive(disegnaDrive);
    const controllo = setInterval(disegnaDrive, 30e3);   // l'accesso scade da solo dopo ~50 minuti
    boxDrive?.addEventListener("click", async (e) => {
      if (e.target.closest("#p-drive-collega")) {
        try { await store.collegaDrive(); flash("Drive collegato.", "success"); }
        catch (err) { if (err?.code !== "auth/popup-closed-by-user") flash("Drive non collegato: " + (err.code || err.message), "error", 9000); }
      } else if (e.target.closest("#p-drive-scollega")) {
        await store.scollegaDrive();
        flash("Drive scollegato. I file restano sul tuo Drive.", "info");
      }
    });

    // Backup dei dati su Drive (core/backup.js): ultimo backup, Fai ora, Ripristina, ogni quanto e quante copie
    const boxBackup = root.querySelector("#p-backup");
    const disegnaBackup = () => {
      if (!boxBackup) return;
      const imp = impBackup(profilo), st = statoBackup(), u = st.ultimo;
      const opz = (val, scelte) => scelte.map(([v, t]) => `<option value="${v}" ${Number(val) === v ? "selected" : ""}>${t}</option>`).join("");
      const gg = giorniDa(u);
      const ultimo = st.inCorso ? `<span class="dt-giro"></span> Backup in corso…`
        : u?.quando ? `Ultimo backup: <strong>${esc(quandoBackup(u.quando))}</strong>${gg >= 1 ? ` (${gg === 1 ? "ieri" : `${gg} giorni fa`})` : ""} · ${fmtPeso(u.dimensione || 0)}`
        : st.caricato ? "Nessun backup ancora." : "";
      boxBackup.innerHTML = `
        <div class="pc-testa">
          <div><strong class="profilo-drive-tit">${ICONA_BACKUP} Backup dei dati</strong>
            <div class="text-small text-muted">Una copia di tutti i tuoi dati (Timesheet, commesse, attività, pratiche, rubrica, profilo) nella cartella GS Hub/Backup del tuo Drive.</div></div>
          <label class="pc-interruttore"><input type="checkbox" id="pb-attivo" ${imp.attivo ? "checked" : ""}><span>Automatico</span></label>
        </div>
        <div class="pc-corpo" ${imp.attivo ? "" : "hidden"}>
          <div class="pc-quando pb-quando">
            <div class="form-group"><label for="pb-ogni">Quando</label>
              <select class="form-control" id="pb-ogni">${opz(imp.ogniGiorni, SCELTE_FREQUENZA)}</select></div>
            <div class="form-group"><label for="pb-copie">Copie da tenere</label>
              <select class="form-control" id="pb-copie">${opz(imp.copie, SCELTE_COPIE.map((n) => [n, `le ultime ${n}`]))}</select></div>
          </div>
          <div class="text-small text-muted">Si fa da solo alla prima apertura dell'app, quando è ora. Con queste scelte puoi tornare indietro di ${copertura(imp)}; le copie più vecchie vanno nel cestino di Drive.</div>
        </div>
        <div class="pb-stato">
          <div class="text-small pb-ultimo">${ultimo}${st.errore && !st.inCorso ? `<div class="pb-errore">${esc(st.errore)}</div>` : ""}</div>
          <div class="row pb-azioni">
            ${u?.cartella ? `<a class="btn" href="https://drive.google.com/drive/folders/${esc(u.cartella)}" target="_blank" rel="noopener">Apri cartella</a>` : ""}
            <button class="btn" type="button" id="pb-ripristina" ${st.inCorso ? "disabled" : ""}>Ripristina…</button>
            <button class="btn btn-primary" type="button" id="pb-ora" ${st.inCorso ? "disabled" : ""}>Fai il backup ora</button>
          </div>
        </div>`;
    };
    disegnaBackup();
    const smettiBackup = onBackup(disegnaBackup);
    if (boxBackup) caricaStato(store);
    boxBackup?.addEventListener("change", async () => {
      const backup = {
        attivo: boxBackup.querySelector("#pb-attivo").checked,
        ogniGiorni: Number(boxBackup.querySelector("#pb-ogni")?.value ?? impBackup(profilo).ogniGiorni),
        copie: Number(boxBackup.querySelector("#pb-copie")?.value ?? impBackup(profilo).copie),
      };
      profilo = { ...profilo, backup };
      aggiornaProfilo(profilo);
      disegnaBackup();
      try { await salvaImpostazioni(store, backup); flash("Impostazioni del backup salvate.", "success"); }
      catch (err) { console.error(err); flash("Impostazione non salvata: " + (err.code || err.message), "error", 6000); }
    });
    boxBackup?.addEventListener("click", async (e) => {
      if (e.target.closest("#pb-ripristina")) return apriRipristino({ store, profilo });
      if (!e.target.closest("#pb-ora")) return;
      try { await backupOra(store, profilo); flash("Backup salvato su Drive.", "success"); }
      catch (err) { console.error(err); flash("Backup non riuscito: " + messaggioErrore(store, err), "error", 8000); }
    });

    // #/impostazioni?sezione=chiusura (dalla Dashboard o dalla ricerca): porta al riquadro e lo evidenzia
    const box = params?.get("sezione") && root.querySelector(`[data-sezione="${CSS.escape(params.get("sezione"))}"]`);
    if (params?.get("sezione")) parametri({ sezione: null });
    if (box) requestAnimationFrame(() => { box.scrollIntoView({ block: "center" }); box.classList.add("is-evidenziato"); });

    return () => { smettiDrive(); smettiBackup(); clearInterval(controllo); };
  },
};
