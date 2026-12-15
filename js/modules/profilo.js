// Modulo Profilo: dati personali e di lavoro dell'utente.

import { cancellaBozzeUtente } from "../core/bozze.js";
import { h, esc, flash, monogramma, icons, titoloPagina } from "../core/ui.js";
import { statoDrive, iconaDrive } from "../core/stato-sync.js";
import { onDrive, cartellaPrincipale } from "../core/drive.js";
import { impostazioni, CONTROLLI, descriviPeriodo } from "../core/chiusura.js";
import { parametri } from "../core/navigazione.js";
import { impostazioni as impBackup, statoBackup, onBackup, backupOra, salvaImpostazioni, messaggioErrore, copertura,
  quandoBackup, fmtPeso, giorniDa, caricaStato, SCELTE_FREQUENZA, SCELTE_COPIE, ICONA_BACKUP } from "../core/backup.js";
import { apriRipristino } from "../core/backup-dialogo.js";
import { CAMPI_PROFILO, COLL_PROFILO, ID_PROFILO, nomeCompleto, COLORI_MONOGRAMMA, coloreMonogramma } from "../core/profilo.js";

const iconaPersona = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M10.561 8.073a6.005 6.005 0 0 1 3.432 5.142.75.75 0 1 1-1.498.07 4.5 4.5 0 0 0-8.99 0 .75.75 0 0 1-1.498-.07 6.004 6.004 0 0 1 3.431-5.142 3.999 3.999 0 1 1 5.123 0ZM10.5 5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z"/></svg>';

export default {
  id: "profilo",
  title: "Profilo",
  icon: iconaPersona,

  async render(root, { store, user, profilo, aggiornaProfilo, params }) {
    const campo = (c) => {
      if (c.sezione) return `<h3 class="form-section">${esc(c.sezione)}</h3>`;
      const v = profilo[c.id] ?? "";
      return `<div class="form-group">
        <label for="p-${c.id}">${esc(c.label)}</label>
        <input class="form-control" id="p-${c.id}" name="${c.id}" type="${c.type || "text"}"
          ${c.step ? `step="${c.step}"` : ""} ${c.min ? `min="${c.min}"` : ""} ${c.max ? `max="${c.max}"` : ""}
          ${c.upper ? 'style="text-transform:uppercase"' : ""} value="${esc(v)}" autocomplete="off">
        ${c.nota ? `<span class="note">${esc(c.nota)}</span>` : ""}
      </div>`;
    };

    root.appendChild(h(titoloPagina("Profilo", iconaPersona)));
    root.appendChild(h(`
      <div class="layout">
        <aside class="stack">
          <div class="profile">
            <span class="avatar-lg" id="p-anteprima">${monogramma(nomeCompleto(profilo, user), 64)}</span>
            <div style="min-width:0">
              <div class="profile-name" id="p-nome-completo">${esc(nomeCompleto(profilo, user))}</div>
              <div class="profile-sub">${esc(profilo.ruolo || profilo.email || "")}</div>
            </div>
          </div>
          <div class="mono-colori-box">
            <div class="mono-colori-tit">Colore <span class="text-muted" id="p-colore-nome">${esc(coloreMonogramma(profilo.colore).nome)}</span></div>
            <div class="mono-colori" role="radiogroup" aria-label="Colore del monogramma">
              ${COLORI_MONOGRAMMA.map((c) => `<button type="button" class="mono-colore" role="radio" data-colore="${c.id}" title="${esc(c.nome)}" aria-label="${esc(c.nome)}"
                aria-checked="${coloreMonogramma(profilo.colore).id === c.id}" style="background:${c.c2}"></button>`).join("")}
            </div>
          </div>
        </aside>
        <section>
          <form id="form-profilo" class="profilo-form">
            ${CAMPI_PROFILO.map(campo).join("")}
            <div class="row" style="margin-top:8px">
              <button class="btn btn-primary" type="submit">Salva profilo</button>
              <span class="text-small text-muted" id="p-stato"></span>
            </div>
          </form>
          <div class="profilo-esci">
            <div><strong>Aspetto</strong><div class="text-small text-muted">Tema scuro o chiaro. Vale su questo dispositivo.</div></div>
            <select class="form-control" id="p-tema" style="width:auto">
              <option value="dark">Dark</option>
              <option value="light" ${localStorage.getItem("gs:tema") === "light" ? "selected" : ""}>Light</option>
            </select>
          </div>
          <div class="profilo-esci profilo-chiusura" id="p-chiusura"></div>
          ${typeof store.collegaDrive === "function" ? `<div class="profilo-esci" id="p-drive"></div>
            <div class="profilo-esci profilo-chiusura profilo-backup" id="p-backup"></div>` : ""}
          ${store.mode === "firebase" ? `<div class="profilo-esci">
            <div><strong>Esci da GS Hub</strong><div class="text-small text-muted">Connesso come ${esc(user.email || "")}</div></div>
            <button class="btn btn-danger" type="button" id="p-esci">${icons.signOut} Esci</button>
          </div>` : ""}
        </section>
      </div>`));

    // Chiusura del mese: quando compare in Dashboard e cosa controlla. Si salva da sola a ogni modifica.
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
    // #/profilo?sezione=chiusura (dalla Dashboard): porta al riquadro
    if (params?.get("sezione") === "chiusura") {
      parametri({ sezione: null });
      requestAnimationFrame(() => { boxChiusura.scrollIntoView({ block: "center" }); boxChiusura.classList.add("is-evidenziato"); });
    }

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
    caricaStato(store);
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
    if (params?.get("sezione") === "backup" && boxBackup) {
      parametri({ sezione: null });
      requestAnimationFrame(() => { boxBackup.scrollIntoView({ block: "center" }); boxBackup.classList.add("is-evidenziato"); });
    }

    // Uscendo, la copia dei dati e le modifiche non ancora inviate si tolgono da questo dispositivo
    root.querySelector("#p-esci")?.addEventListener("click", () => {
      const n = store.statoSync?.().attesa || 0;
      if (n && !confirm(`Ci ${n === 1 ? "è 1 modifica" : `sono ${n} modifiche`} non ancora ${n === 1 ? "inviata" : "inviate"} al database: uscendo ${n === 1 ? "andrà persa" : "andranno perse"}.\n\nPer non perderle, annulla e aspetta di vedere "Sincronizzato". Vuoi uscire comunque?`)) return;
      cancellaBozzeUtente(store.user?.uid).finally(() => store.signOut()); // anche i moduli lasciati a metà (core/bozze.js)
    });
    root.querySelector("#p-tema").addEventListener("change", (e) => {
      const light = e.target.value === "light";
      localStorage.setItem("gs:tema", light ? "light" : "dark");
      if (light) document.documentElement.dataset.tema = "light";
      else delete document.documentElement.dataset.tema;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = light ? "#f3f3f5" : "#0f1012"; });
    });
    const form = root.querySelector("#form-profilo");
    const leggi = () => {
      const dati = {};
      for (const c of CAMPI_PROFILO) {
        if (!c.id) continue;
        let v = form.elements[c.id].value.trim();
        if (c.upper) v = v.toUpperCase();
        dati[c.id] = c.type === "number" ? (v === "" ? "" : Number(v.replace(",", "."))) : v;
      }
      return dati;
    };

    // Colore del monogramma: si applica subito e si salva da solo (update, non tocca gli altri campi)
    root.querySelector(".mono-colori").addEventListener("click", async (e) => {
      const b = e.target.closest(".mono-colore");
      if (!b) return;
      const colore = b.dataset.colore;
      root.querySelectorAll(".mono-colore").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      root.querySelector("#p-colore-nome").textContent = coloreMonogramma(colore).nome;
      profilo = { ...profilo, colore };
      aggiornaProfilo(profilo);
      try { await store.update(COLL_PROFILO, ID_PROFILO, { colore }); }
      catch (err) { console.error(err); flash("Colore non salvato: " + (err.code || err.message), "error", 6000); }
    });

    // Anteprima del monogramma mentre si scrive
    form.addEventListener("input", (e) => {
      if (e.target.name !== "nome" && e.target.name !== "cognome") return;
      const n = nomeCompleto(leggi(), user);
      root.querySelector("#p-anteprima").innerHTML = monogramma(n, 64);
      root.querySelector("#p-nome-completo").textContent = n;
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const dati = leggi();
      if (dati.oreGiornaliere !== "" && !(dati.oreGiornaliere > 0 && dati.oreGiornaliere <= 24)) {
        flash("Le ore standard devono essere un numero tra 0 e 24.", "error");
        return;
      }
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        if (profilo.colore) dati.colore = profilo.colore; // set riscrive tutto: il colore scelto non va perso
        if (profilo.chiusura) dati.chiusura = profilo.chiusura; // e nemmeno le impostazioni della chiusura del mese
        if (profilo.backup) dati.backup = profilo.backup;       // e quelle del backup
        await store.set(COLL_PROFILO, ID_PROFILO, dati);
        aggiornaProfilo({ ...profilo, ...dati });
        flash("Profilo salvato.", "success");
      } catch (err) {
        console.error(err);
        flash("Errore di salvataggio: " + (err.code || err.message), "error", 6000);
      } finally {
        btn.disabled = false;
      }
    });

    return () => { smettiDrive(); smettiBackup(); clearInterval(controllo); };
  },
};
