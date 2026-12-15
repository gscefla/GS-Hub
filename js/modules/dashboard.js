// Dashboard: riepilogo di presenze, to-do e commesse, con azioni veloci.
import { inSospeso, stato, htmlStato, cambiaStato } from "../core/pratiche.js";
import { apriRimborso, apriRichiesta } from "../core/dettaglio-pratiche.js";
import { bell, scadenzeVicine, aggiornaBadgeTodo, riassunto, nascostoOggi, nascondiOggi, htmlVoce, chiudi } from "../core/promemoria.js";
import { h, esc, flash, icons, monogramma, annullabile, nuovoId } from "../core/ui.js";
import { nomeCompleto, oreStandard } from "../core/profilo.js";
import { impostazioni, meseDaChiudere, controlli, nascostaOggi, nascondiOggi as nascondiChiusura, MESI as MESI_C, COLL_UTE } from "../core/chiusura.js";
import { statoBackup, onBackup, backupOra, messaggioErrore, giorniDa, nascostoOggi as backupNascosto, nascondiOggi as nascondiBackup, ICONA_BACKUP } from "../core/backup.js";
import { caricaCommesse, registraCommessa, caricaClienti, htmlCommessa, chiaveCommessa } from "../core/commesse.js";
import {
  TIPI, TIPI_ASSENZA, iso, oggiIso, festivita, settimanaIso, isWeekend,
  parseOre, fmtOre, fmtSaldo, recordVuoto,
} from "./presenze.js";

const ic = {
  checklist: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 1.75v11.5c0 .138.112.25.25.25h3.17a.75.75 0 0 1 0 1.5H2.75A1.75 1.75 0 0 1 1 13.25V1.75C1 .784 1.784 0 2.75 0h8.5C12.216 0 13 .784 13 1.75v7.736a.75.75 0 0 1-1.5 0V1.75a.25.25 0 0 0-.25-.25h-8.5a.25.25 0 0 0-.25.25Zm13.274 9.537v-.001l-4.557 4.45a.75.75 0 0 1-1.055-.008l-1.943-1.95a.75.75 0 0 1 1.062-1.058l1.419 1.425 4.026-3.932a.75.75 0 1 1 1.048 1.074ZM4.75 4h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM4 7.75A.75.75 0 0 1 4.75 7h2a.75.75 0 0 1 0 1.5h-2A.75.75 0 0 1 4 7.75Z"/></svg>',
  briefcase: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.75 0h2.5C10.216 0 11 .784 11 1.75V3h3.25c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25v-8.5C0 3.784.784 3 1.75 3H5V1.75C5 .784 5.784 0 6.75 0ZM3.5 9.5a3.49 3.49 0 0 1-2-.627v4.377c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V8.873a3.49 3.49 0 0 1-2 .627Zm-1.75-5a.25.25 0 0 0-.25.25V6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V4.75a.25.25 0 0 0-.25-.25H1.75ZM9.5 3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25V3Z"/></svg>',
  inbox: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.8 2.06A1.75 1.75 0 0 1 4.41 1h7.18c.7 0 1.333.417 1.61 1.06l2.74 6.395c.04.093.06.194.06.295v4.5A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25v-4.5c0-.101.02-.202.06-.295Zm1.61.44a.25.25 0 0 0-.23.152L1.887 8H4.75a.75.75 0 0 1 .6.3L6.625 10h2.75l1.275-1.7a.75.75 0 0 1 .6-.3h2.863L11.82 2.652a.25.25 0 0 0-.23-.152Zm10.09 7h-2.875l-1.275 1.7a.75.75 0 0 1-.6.3h-3.5a.75.75 0 0 1-.6-.3L4.375 9.5H1.5v3.75c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25Z"/></svg>',
  home: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.906.664a1.749 1.749 0 0 1 2.187 0l5.25 4.2c.415.332.657.835.657 1.367v7.019A1.75 1.75 0 0 1 13.25 15h-3.5a.75.75 0 0 1-.75-.75V9H7v5.25a.75.75 0 0 1-.75.75h-3.5A1.75 1.75 0 0 1 1 13.25V6.23c0-.531.242-1.034.657-1.366l5.25-4.2Zm1.25 1.171a.25.25 0 0 0-.312 0l-5.25 4.2a.25.25 0 0 0-.094.196v7.019c0 .138.112.25.25.25H5.5V8.25a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 .75.75v5.25h2.75a.25.25 0 0 0 .25-.25V6.23a.25.25 0 0 0-.094-.195Z"/></svg>',
  plus: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z"/></svg>',
  alert: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
};

const GIORNI = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
const MESI = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const fmtData = (k) => new Date(k + "T00:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "short" });

function saluto(d = new Date()) {
  const o = d.getHours();
  return o < 13 ? "Buongiorno" : o < 18 ? "Buon pomeriggio" : "Buonasera";
}

export default {
  id: "dashboard",
  title: "Dashboard",
  icon: ic.home,

  async render(root, { store, user, profilo }) {
    const ORE = oreStandard(profilo);
    const nome = (profilo?.nome || nomeCompleto(profilo, user).split(" ")[0] || "").trim();
    const oggi = oggiIso();
    const now = new Date();
    const anno = now.getFullYear(), mese = now.getMonth();

    // Lunedì della settimana corrente
    const lun = new Date(now); lun.setHours(0, 0, 0, 0); lun.setDate(lun.getDate() - ((lun.getDay() + 6) % 7));

    let records = {}, todo = [], commesse = [], rimborsi = [], richieste = [], clienti = new Map(), ute = [];
    try {
      const [pres, td, cm, rb, rq, cli, ut] = await Promise.all([
        store.listRange("presenze", "data", `${anno - 1}-12-01`, `${anno}-12-31`),
        store.list("todo"),
        caricaCommesse(store),
        store.list("rimborsi").catch(() => []),
        store.list("richieste").catch(() => []),
        caricaClienti(store),
        store.list(COLL_UTE).catch(() => []),
      ]);
      clienti = cli; ute = ut;
      records = Object.fromEntries(pres.map((r) => [r.data, r]));
      todo = td; commesse = cm; rimborsi = rb; richieste = rq;
    } catch (e) {
      console.error(e);
      flash("Impossibile caricare i dati della dashboard.", "error");
    }
    const primoCompilato = Object.keys(records).filter((k) => !recordVuoto(records[k])).sort()[0];

    // Ore e ore previste tra due date (fino a oggi compreso se compilato)
    function conteggio(daIso, aIso) {
      let ore = 0, previste = 0;
      const d = new Date(daIso + "T00:00:00"), fine = new Date(aIso + "T00:00:00");
      for (; d <= fine; d.setDate(d.getDate() + 1)) {
        const k = iso(d), r = records[k];
        if (r) ore += Number(r.ore) || 0;
        const feriale = !isWeekend(d) && !festivita(d.getFullYear())[k] && !(r && TIPI_ASSENZA.includes(r.tipo));
        const passato = k < oggi || (k === oggi && r && !recordVuoto(r));
        if (feriale && primoCompilato && k >= primoCompilato && passato) previste += ORE;
      }
      return { ore, previste, saldo: ore - previste };
    }

    function giorniDaCompilare() {
      const out = [];
      const d = new Date(anno, mese, 1);
      for (; iso(d) < oggi; d.setDate(d.getDate() + 1)) {
        const k = iso(d);
        if (isWeekend(d) || festivita(anno)[k] || !recordVuoto(records[k])) continue;
        if (primoCompilato && k >= primoCompilato) out.push(k);
      }
      return out;
    }

    root.appendChild(h(`
      <div class="dash">
        <datalist id="dash-elenco-commesse">${commesse.map((c) => `<option value="${esc(c)}"></option>`).join("")}</datalist>
        <div class="dash-head">
          <div class="dash-utente">
            <a class="avatar-lg" href="#/profilo" title="Apri il profilo">${monogramma(nomeCompleto(profilo, user), 56)}</a>
            <div style="min-width:0">
              <h2 class="dash-title">${saluto()}${nome ? `, ${esc(nome)}` : ""}</h2>
              <div class="text-muted">${profilo?.ruolo ? `${esc(profilo.ruolo)} · ` : ""}<span style="text-transform:capitalize">${now.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</span> · W${settimanaIso(now)}</div>
            </div>
          </div>
          <div class="dash-azioni">
            <a class="btn" href="#/presenze">${icons.calendar}<span>Timesheet</span></a>
            <a class="btn" href="#/commesse?modo=nuova">${ic.plus}<span>Nuova commessa</span></a>
          </div>
        </div>
        <!-- Promemoria: attività scadute, in scadenza oggi o domani (compare solo se ce ne sono) -->
        <div id="dash-promemoria"></div>
        <!-- Chiusura del mese: compare a cavallo della fine del mese (quando: Impostazioni → Chiusura del mese) -->
        <div id="dash-chiusura"></div>
        <!-- Backup da fare: il backup automatico non è potuto partire da solo (serve un clic per Drive) -->
        <div id="dash-backup"></div>
        <!-- Riepilogo numerico: settimana, mese, saldo e giorni da compilare -->
        <div class="dash-kpi" id="dash-kpi"></div>
        <div class="dash-grid">
          <!-- Sinistra: le ore (registrazione, settimana, ripartizione per commessa) -->
          <div class="stack dash-col-ore">
            <div class="Box dash-oggi" id="dash-oggi"></div>
            <div class="Box" id="dash-settimana"></div>
            <div class="Box" id="dash-commesse"></div>
          </div>
          <!-- Destra: le cose da fare (attività e pratiche) -->
          <div class="stack dash-col-fare">
            <div class="Box" id="dash-todo"></div>
            <div class="Box" id="dash-pratiche"></div>
          </div>
        </div>
      </div>`));
    const $ = (s) => root.querySelector(s);

    // Pratiche in sospeso: il dettaglio si apre qui sopra la Dashboard, senza cambiare pagina
    root.addEventListener("click", (e) => {
      const a = e.target.closest(".dash-prat-testo[data-id]");
      if (!a || e.metaKey || e.ctrlKey) return;
      const s = (a.dataset.tipo === "rimborsi" ? rimborsi : richieste).find((x) => x.id === a.dataset.id);
      if (!s) return;
      e.preventDefault();
      const lista = a.dataset.tipo === "rimborsi" ? rimborsi : richieste;
      const agg = { tolto: () => { const i = lista.indexOf(s); if (i >= 0) lista.splice(i, 1); renderPratiche(); },
        rimesso: () => { if (!lista.includes(s)) lista.push(s); renderPratiche(); },
        onStato: (prima) => { renderPratiche(); avvisoChiusa(a.dataset.tipo, s, prima); } };
      if (a.dataset.tipo === "rimborsi") apriRimborso(s, { store, clienti, ...agg });
      else apriRichiesta(s, { store, profilo, ...agg });
    });

    // Stato cambiato dal menu della riga, come nello storico
    root.addEventListener("change", async (e) => {
      const sel = e.target.closest("#dash-pratiche .pr-stato");
      if (!sel) return;
      const tipo = sel.closest(".dash-prat").dataset.tipo;
      const s = (tipo === "rimborsi" ? rimborsi : richieste).find((x) => x.id === sel.dataset.id);
      if (!s) return;
      const prima = await cambiaStato(store, tipo, s, sel.value, renderPratiche);
      if (prima) avvisoChiusa(tipo, s, prima);
    });
    // Una pratica chiusa (pagata, approvata, rifiutata) esce dal riquadro: avviso con Annulla
    function avvisoChiusa(tipo, s, prima) {
      if (inSospeso(tipo, s) || !inSospeso(tipo, prima)) return;
      annullabile(`Stato aggiornato a “${stato(tipo, s).label}”: la pratica esce dal riquadro.`, () => cambiaStato(store, tipo, s, prima.stato || "dainviare", renderPratiche));
    }

    function renderKpi() {
      const sett = conteggio(iso(lun), iso(new Date(lun.getFullYear(), lun.getMonth(), lun.getDate() + 6)));
      const m = conteggio(`${anno}-${String(mese + 1).padStart(2, "0")}-01`, iso(new Date(anno, mese + 1, 0)));
      const manc = giorniDaCompilare();
      const kpi = [
        { label: `Settimana W${settimanaIso(now)}`, val: `${fmtOre(sett.ore)}h`, sub: `su ${fmtOre(sett.previste)}h previste`, bar: sett.previste ? Math.min(100, (sett.ore / sett.previste) * 100) : 0 },
        { label: MESI[mese][0].toUpperCase() + MESI[mese].slice(1), val: `${fmtOre(m.ore)}h`, sub: `su ${fmtOre(m.previste)}h previste`, bar: m.previste ? Math.min(100, (m.ore / m.previste) * 100) : 0 },
        { label: "Saldo del mese", val: fmtSaldo(m.saldo), sub: m.saldo >= 0 ? "ore in più" : "ore da recuperare", cls: m.saldo < 0 ? "is-neg" : m.saldo > 0 ? "is-pos" : "" },
        { label: "Da compilare", val: manc.length ? `${manc.length} ${manc.length === 1 ? "giorno" : "giorni"}` : "Nessuno", cls: manc.length ? "is-warn" : "is-pos",
          html: manc.length ? `${manc.slice(0, 4).map((k) => `<a href="#/presenze?g=${k}" title="Apri il ${fmtData(k)} nel Timesheet">${fmtData(k)}</a>`).join(", ")}${manc.length > 4 ? "…" : ""}` : `${MESI[mese]} in regola` },
      ];
      $("#dash-kpi").innerHTML = kpi.map((k) => `
        <div class="Box dash-card ${k.cls || ""}">
          <div class="dash-card-label">${esc(k.label)}</div>
          <div class="dash-card-val">${esc(k.val)}</div>
          <div class="dash-card-sub">${k.html ?? esc(k.sub)}</div>
          ${k.bar != null ? `<div class="dash-bar"><span style="width:${k.bar.toFixed(0)}%"></span></div>` : ""}
        </div>`).join("");
    }

    function renderOggi() {
      const r = records[oggi] || {};
      const tipi = Object.entries(TIPI).map(([k, t]) => `<option value="${k}" ${k === (r.tipo || "lavoro") ? "selected" : ""}>${t.label}</option>`).join("");
      $("#dash-oggi").innerHTML = `
        <div class="Box-header"><span class="Box-title">${icons.clock} Registra oggi</span>
          ${recordVuoto(records[oggi]) ? '<span class="Label Label--attention">Da fare</span>' : '<span class="Label Label--success">Registrato</span>'}</div>
        <form class="Box-body dash-oggi-form" id="dash-oggi-form">
          <input class="form-control" name="ore" inputmode="decimal" placeholder="Ore" value="${esc(fmtOre(r.ore))}" aria-label="Ore lavorate oggi">
          <select class="form-control" name="tipo" aria-label="Tipo">${tipi}</select>
          <input class="form-control" name="commessa" data-commessa="dash-elenco-commesse" placeholder="Commessa" autocomplete="off" value="${esc(r.commessa || "")}" aria-label="Commessa">
          <button class="btn btn-primary" type="submit">Salva</button>
          <div class="dash-chips">${[8.25, 7].map((o) => `<button type="button" class="btn btn-sm" data-ore="${o}">${fmtOre(o)}h</button>`).join("")}
            <button type="button" class="btn btn-sm" data-copia>Come ieri</button></div>
        </form>`;
      const f = $("#dash-oggi-form");
      f.querySelectorAll("[data-ore]").forEach((b) => b.addEventListener("click", () => { f.ore.value = fmtOre(Number(b.dataset.ore)); }));
      f.querySelector("[data-copia]").addEventListener("click", () => {
        const prec = Object.keys(records).filter((k) => k < oggi && !recordVuoto(records[k])).sort().pop();
        if (!prec) return flash("Nessun giorno precedente da copiare.", "warn");
        const p = records[prec];
        f.ore.value = fmtOre(p.ore); f.tipo.value = p.tipo || "lavoro"; f.commessa.value = p.commessa || "";
      });
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const ore = parseOre(f.ore.value);
        if (Number.isNaN(ore)) return flash("Ore non valide: usa un numero tra 0 e 24 (es. 7,5 o 7:30).", "error");
        // stessi campi del Timesheet: niente id/aggiornato copiati dal record letto
        const rec = { data: oggi, ore: ore ?? 0, tipo: f.tipo.value, commessa: f.commessa.value.trim(), note: records[oggi]?.note || "" };
        try {
          const prima = records[oggi];
          await store.set("presenze", oggi, rec);
          if (rec.commessa) registraCommessa(store, rec.commessa);
          records[oggi] = rec;
          aggiornaTutto();
          // Se oggi era già compilato, il salvataggio lo sovrascrive: si può tornare indietro
          if (prima && !recordVuoto(prima)) annullabile(`Oggi aggiornato: ${fmtOre(prima.ore) || 0}h → ${fmtOre(rec.ore) || 0}h`, async () => {
            const { id: _id, aggiornato: _agg, ...vecchio } = prima;
            await store.set("presenze", oggi, vecchio); records[oggi] = prima; aggiornaTutto();
          });
          else flash("Ore di oggi salvate.", "success");
        } catch (err) { console.error(err); flash("Salvataggio non riuscito.", "error"); }
      });
    }

    function renderSettimana() {
      const giorni = [...Array(7)].map((_, i) => new Date(lun.getFullYear(), lun.getMonth(), lun.getDate() + i));
      const max = Math.max(ORE, ...giorni.map((d) => Number(records[iso(d)]?.ore) || 0));
      $("#dash-settimana").innerHTML = `
        <div class="Box-header"><span class="Box-title">${icons.calendar} Questa settimana</span>
          <span class="text-small text-muted">W${settimanaIso(now)} · <strong class="dash-sett-tot">${fmtOre(giorni.reduce((t, d) => t + (Number(records[iso(d)]?.ore) || 0), 0))}h</strong></span><span class="spacer"></span><a class="text-small" href="#/presenze">Apri il timesheet</a></div>
        <div class="Box-body dash-week">
          ${giorni.map((d) => {
            const k = iso(d), r = records[k], o = Number(r?.ore) || 0;
            const festa = isWeekend(d) || festivita(d.getFullYear())[k];
            const assenza = r && TIPI_ASSENZA.includes(r.tipo);
            const manca = !festa && k < oggi && recordVuoto(r) && primoCompilato && k >= primoCompilato;
            return `<a class="dash-day ${k === oggi ? "is-today" : ""} ${festa ? "is-off" : ""} ${manca ? "is-manca" : ""}" href="#/presenze?g=${k}" title="Apri il ${fmtData(k)} nel Timesheet">
              <div class="dash-day-val">${o ? fmtOre(o) : assenza ? esc(TIPI[r.tipo].label.slice(0, 3)) : manca ? "da<br>compilare" : ""}</div>
              <div class="dash-day-col"><span class="${assenza ? "is-assenza" : o > ORE ? "is-extra" : ""}" style="height:${assenza ? 100 : ((o / max) * 100).toFixed(0)}%${o > ORE ? `;--x:${(((o - ORE) / o) * 100).toFixed(0)}%` : ""}"></span></div>
              <div class="dash-day-lbl">${GIORNI[d.getDay()]}<br><strong>${d.getDate()}</strong></div>
            </a>`;
          }).join("")}
        </div>`;
    }

    // Pratiche in sospeso: rimborsi km non pagati/rifiutati, richieste non approvate/rifiutate.
    function renderPratiche() {
      renderChiusura(); // i rimborsi e le richieste da inviare contano anche nella chiusura del mese
      const fmtB = (k) => (k ? `${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(2, 4)}` : "");
      const eur = (n) => "€ " + (Number(n) || 0).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const voci = [
        ...rimborsi.filter((s) => inSospeso("rimborsi", s)).map((s) => ({ tipo: "rimborsi", s, creato: s.creato,
          titolo: `Rimborso km ${fmtB(s.dataIncarico)}`, sotto: [s.ditta, s.totaleSpese ? eur(s.totaleSpese) : ""].filter(Boolean).join(" · ") })),
        ...richieste.filter((s) => inSospeso("richieste", s)).map((s) => ({ tipo: "richieste", s, creato: s.creato,
          titolo: s.tipo === "ferie" ? `Ferie ${fmtB(s.ferieDal)}${s.ferieAl && s.ferieAl !== s.ferieDal ? ` → ${fmtB(s.ferieAl)}` : ""}` : `Permesso ${fmtB(s.giorno)}`,
          sotto: s.motivo || "" })),
      ].sort((a, b) => String(b.creato || "").localeCompare(String(a.creato || "")));
      const nR = voci.filter((v) => v.tipo === "rimborsi").length, nQ = voci.length - nR;
      const daInviare = voci.filter((v) => stato(v.tipo, v.s).id === "dainviare").length;
      $("#dash-pratiche").innerHTML = `
        <div class="Box-header"><span class="Box-title">${ic.inbox} Richieste in sospeso</span>
          ${voci.length ? `<span class="Counter">${voci.length}</span>` : ""}
          ${daInviare ? `<span class="Label Label--attention">${daInviare} da inviare</span>` : ""}
          <span class="spacer"></span>
          <a class="text-small" href="#/richieste">Apri<span class="dash-prat-apri"> Richieste</span></a></div>
        <div class="dash-prat-sintesi">
          <a href="#/richieste/km?filtro=sospeso" class="dash-prat-tot" title="Rimborsi km in sospeso"><span class="dash-prat-num">${nR}</span><span>Rimborso km</span></a>
          <a href="#/richieste/ferie?filtro=sospeso" class="dash-prat-tot" title="Ferie e permessi in sospeso"><span class="dash-prat-num">${nQ}</span><span>Ferie e Permessi</span></a>
        </div>
        ${voci.length ? voci.slice(0, 5).map((v) => {
          return `<div class="dash-prat" data-tipo="${v.tipo}">
            <a class="dash-prat-testo" href="#/richieste/${v.tipo === "rimborsi" ? "km" : "ferie"}?vedi=${encodeURIComponent(v.s.id)}" data-tipo="${v.tipo}" data-id="${esc(v.s.id)}">
              <strong>${esc(v.titolo)}</strong>${v.sotto ? `<span class="text-small text-muted text-truncate">${esc(v.sotto)}</span>` : ""}</a>
            ${htmlStato(v.tipo, v.s)}</div>`;
        }).join("") + (voci.length > 5 ? `<div class="Box-row text-small text-muted">e altre ${voci.length - 5}…</div>` : "")
        : `<div class="Box-body text-muted text-small">Nessuna richiesta in sospeso: rimborsi pagati, ferie e permessi chiusi.</div>`}`;
    }

    function renderTodo() {
      const aperte = todo.filter((t) => !t.fatto);
      const tra7 = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
      const scadute = aperte.filter((t) => t.scadenza && t.scadenza < oggi);
      const prossime = aperte.filter((t) => t.scadenza && t.scadenza >= oggi && t.scadenza <= tra7);
      const lista = [...scadute, ...prossime].sort((a, b) => a.scadenza.localeCompare(b.scadenza)).slice(0, 6);
      const altre = aperte.length - lista.length;
      $("#dash-todo").innerHTML = `
        <div class="Box-header"><span class="Box-title">${ic.checklist} Attività in scadenza</span>
          ${scadute.length ? `<span class="Label Label--danger">${scadute.length} scadut${scadute.length === 1 ? "a" : "e"}</span>` : ""}
          <span class="spacer"></span><a class="text-small" href="#/todo">Tutte (${aperte.length})</a></div>
        ${lista.length ? lista.map((t) => {
          const sc = t.scadenza < oggi, og = t.scadenza === oggi;
          return `<div class="todo-row" data-id="${esc(t.id)}">
            <input type="checkbox" class="todo-check" aria-label="Completata">
            <span class="todo-title">${esc(t.titolo)}${t.commessa ? `<span class="dash-todo-comm">${htmlCommessa(t.commessa, clienti)}</span>` : ""}</span>
            <span class="Label ${sc ? "Label--danger" : og ? "Label--attention" : "Label--secondary"}">${sc ? "Scaduta " + fmtData(t.scadenza) : og ? "Oggi" : fmtData(t.scadenza)}</span>
          </div>`;
        }).join("") : `<div class="Box-body text-muted text-small">Nessuna attività scaduta o in scadenza nei prossimi 7 giorni.${altre > 0 ? ` Hai altre ${altre} attività aperte.` : ""}</div>`}
        <form class="dash-todo-new" id="dash-todo-form">
          <input class="form-control" name="titolo" placeholder="Nuova attività veloce…" autocomplete="off" aria-label="Nuova attività" required>
          <input class="form-control" name="commessa" data-commessa="dash-elenco-commesse" placeholder="Commessa" autocomplete="off" aria-label="Commessa">
          <label class="campo-data is-vuoto"><span class="campo-data-ph" aria-hidden="true">Scadenza</span><input class="form-control" name="scadenza" type="date" aria-label="Scadenza"></label>
          <button class="btn" type="submit">${ic.plus}<span>Aggiungi</span></button>
        </form>`;
      const fScad = $("#dash-todo-form [name=scadenza]");
      const segna = () => fScad.closest(".campo-data").classList.toggle("is-vuoto", !fScad.value);
      fScad.addEventListener("input", segna); fScad.addEventListener("change", segna);
      $("#dash-todo").querySelectorAll(".todo-check").forEach((cb) => cb.addEventListener("change", async () => {
        const id = cb.closest("[data-id]").dataset.id;
        const t = todo.find((x) => x.id === id);
        try {
          await store.update("todo", id, { fatto: true, completato: Date.now() }); t.fatto = true; renderTodo(); renderPromemoria();
          annullabile(`Completata: ${t.titolo}`, async () => { await store.update("todo", id, { fatto: false, completato: null }); t.fatto = false; renderTodo(); renderPromemoria(); });
        }
        catch (e) { console.error(e); cb.checked = false; flash("Aggiornamento non riuscito.", "error"); }
      }));
      $("#dash-todo-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target;
        const titolo = f.titolo.value.trim();
        if (!titolo) return;
        const t = { titolo, commessa: f.commessa.value.trim(), scadenza: f.scadenza.value || "", fatto: false, creato: Date.now() };
        const id = nuovoId();
        try {
          await store.set("todo", id, t);
          if (t.commessa) registraCommessa(store, t.commessa);
          todo.push({ id, ...t });
          flash("Attività aggiunta.", "success");
          renderTodo(); renderCommesse(); renderPromemoria();
          $("#dash-todo-form [name=titolo]").focus();
        }
        catch (err) { console.error(err); flash("Salvataggio non riuscito.", "error"); }
      });
    }

    // Striscia in alto con le attività scadute, di oggi e di domani.
    // "×" la nasconde fino a domani.
    function renderPromemoria() {
      const box = $("#dash-promemoria");
      aggiornaBadgeTodo(todo);
      const s = scadenzeVicine(todo, now);
      const r = riassunto(s);
      if (!r.n || nascostoOggi(oggi)) { box.className = ""; box.innerHTML = ""; return; }
      const urgente = s.scadute.length + s.perOggi.length > 0;
      const voci = [...s.scadute.map((t) => htmlVoce(t, "scaduta", fmtData)), ...s.perOggi.map((t) => htmlVoce(t, "oggi", fmtData)), ...s.perDomani.map((t) => htmlVoce(t, "domani", fmtData))];
      box.className = `promemoria ${urgente ? "is-urgente" : ""}`;
      box.innerHTML = `
        <span class="promemoria-icona">${bell}</span>
        <div class="promemoria-corpo">
          <div class="promemoria-titolo"><strong>${esc(r.testo)}</strong></div>
          <div class="promemoria-voci">${voci.slice(0, 4).join("")}${voci.length > 4 ? `<a class="promemoria-altre" href="#/todo?filtro=scadenza">+${voci.length - 4}</a>` : ""}</div>
        </div>
        <a class="btn btn-sm promemoria-apri" href="#/todo?filtro=scadenza">Apri</a>
        <button type="button" class="promemoria-chiudi" title="Nascondi fino a domani" aria-label="Nascondi fino a domani">${chiudi}</button>`;
      box.querySelector(".promemoria-chiudi").addEventListener("click", () => { nascondiOggi(oggi); renderPromemoria(); });
    }

    function renderCommesse() {
      const daM = `${anno}-${String(mese + 1).padStart(2, "0")}-01`;
      const perC = {};
      for (const r of Object.values(records)) {
        if (r.data < daM || r.data > oggi || !r.commessa || !(Number(r.ore) > 0)) continue;
        perC[r.commessa] = (perC[r.commessa] || 0) + Number(r.ore);
      }
      const righe = Object.entries(perC).sort((a, b) => b[1] - a[1]);
      const tot = righe.reduce((s, [, o]) => s + o, 0);
      const aperte = (c) => todo.filter((t) => !t.fatto && (t.commessa || "").toLowerCase() === c.toLowerCase()).length;
      $("#dash-commesse").innerHTML = `
        <div class="Box-header"><span class="Box-title">${ic.briefcase} Ore per commessa · ${MESI[mese]}</span><span class="spacer"></span><a class="text-small" href="#/commesse">Commesse</a></div>
        ${righe.length ? righe.slice(0, 6).map(([c, o]) => `
          <a class="dash-comm" href="#/commesse?c=${encodeURIComponent(chiaveCommessa(c))}">
            <div class="dash-comm-top"><span class="dash-comm-nome">${htmlCommessa(c, clienti)}</span>
              ${aperte(c) ? `<span class="Counter" title="Attività aperte">${aperte(c)}</span>` : ""}
              <span class="spacer"></span><strong>${fmtOre(o)}h</strong></div>
            <div class="dash-bar"><span style="width:${((o / tot) * 100).toFixed(0)}%"></span></div>
          </a>`).join("") : `<div class="Box-body text-muted text-small">Nessuna ora assegnata a una commessa questo mese.</div>`}`;
    }

    // Chiusura del mese: cosa manca per chiudere il mese (giorni vuoti, UTE, pratiche da inviare).
    // "×" la nasconde fino a domani; "Già fatto" sul report UTE lo segna come generato per quel mese.
    function renderChiusura() {
      const box = $("#dash-chiusura");
      const imp = impostazioni(profilo);
      const m = meseDaChiudere(imp, now);
      if (!m || nascostaOggi(oggi)) { box.className = ""; box.innerHTML = ""; return; }
      const voci = controlli(m, imp, { records, ute, rimborsi, richieste, primoCompilato }, now);
      if (!voci.length) { box.className = ""; box.innerHTML = ""; return; }
      const nomeMese = MESI_C[m.mese], mm = `${m.anno}-${String(m.mese + 1).padStart(2, "0")}`;
      const fatte = voci.filter((v) => v.fatto).length, tutto = fatte === voci.length;
      const ok = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>';
      const dettaglio = (v) => {
        if (v.id === "giorni") return v.fatto
          ? { testo: v.restano ? `Compilato fino a ieri · ancora ${v.restano} ${v.restano === 1 ? "giorno" : "giorni"} prima della chiusura` : "Tutti i giorni lavorativi compilati" }
          : { testo: `${v.vuoti.length} ${v.vuoti.length === 1 ? "giorno vuoto" : "giorni vuoti"}: ${v.vuoti.slice(0, 3).map(fmtData).join(", ")}${v.vuoti.length > 3 ? "…" : ""}`, href: `#/presenze?g=${v.vuoti[0]}`, azione: "Compila" };
        if (v.id === "ute") return v.fatto
          ? { testo: v.ultimo?.manuale ? "Segnato come fatto" : v.ultimo?.creato ? `Generato il ${new Date(v.ultimo.creato).toLocaleDateString("it-IT", { day: "numeric", month: "short" })}` : "Generato" }
          : { testo: v.scoperti.length < v.lavorativi ? `Mancano ${v.scoperti.length} giorni dal ${fmtData(v.scoperti[0])}` : `Non ancora generato per ${nomeMese}`,
              href: `#/presenze?m=${mm}&ute=1&da=${m.inizio}&a=${m.fine}`, azione: "Genera", gia: true };
        const tipo = v.id === "rimborsi" ? "km" : "ferie";
        return v.fatto ? { testo: "Niente da inviare" } : { testo: `${v.n} da inviare`, href: `#/richieste/${tipo}?filtro=sospeso`, azione: "Apri" };
      };
      box.className = `Box chiusura ${tutto ? "is-fatto" : ""}`;
      box.innerHTML = `
        <div class="Box-header chiusura-head">
          <span class="Box-title">${icons.calendar} Chiusura di ${nomeMese}</span>
          ${imp.giorno > 0 ? `<span class="text-small text-muted chiusura-periodo">${fmtData(m.inizio)} → ${fmtData(m.fine)}</span>` : ""}
          <span class="Label ${tutto ? "Label--success" : "Label--attention"}">${tutto ? "Tutto in regola" : `${fatte} di ${voci.length} fatte`}</span>
          <span class="spacer"></span>
          <a class="text-small chiusura-imposta" href="#/impostazioni?sezione=chiusura" title="Scegli quando mostrarla e cosa controllare">Impostazioni</a>
          <button type="button" class="promemoria-chiudi" title="Nascondi fino a domani" aria-label="Nascondi fino a domani">${chiudi}</button>
        </div>
        <div class="chiusura-voci">
          ${voci.map((v) => { const d = dettaglio(v); return `
            <div class="chiusura-voce ${v.fatto ? "is-fatto" : ""}" data-id="${v.id}">
              <span class="chiusura-segno">${v.fatto ? ok : ""}</span>
              <div class="chiusura-testo"><strong>${esc(v.label)}</strong><span class="text-small text-muted">${esc(d.testo)}</span></div>
              ${d.href ? `<div class="chiusura-azioni">${d.gia ? `<button type="button" class="btn btn-sm btn-invisible chiusura-gia" title="Il report di ${nomeMese} l'hai già fatto fuori da GS Hub">Già fatto</button>` : ""}<a class="btn btn-sm" href="${d.href}">${esc(d.azione)}</a></div>` : ""}
            </div>`; }).join("")}
        </div>`;
      box.querySelector(".promemoria-chiudi").addEventListener("click", () => { nascondiChiusura(oggi); renderChiusura(); });
      box.querySelector(".chiusura-gia")?.addEventListener("click", async () => {
        const id = nuovoId();
        const rec = { da: m.inizio, a: m.fine, creato: Date.now(), manuale: true };
        try {
          await store.set(COLL_UTE, id, rec); ute.push({ id, ...rec }); renderChiusura();
          annullabile(`Report UTE di ${nomeMese} segnato come fatto.`, async () => { await store.remove(COLL_UTE, id); ute = ute.filter((u) => u.id !== id); renderChiusura(); });
        } catch (err) { console.error(err); flash("Salvataggio non riuscito.", "error"); }
      });
    }

    // Backup dei dati: compare solo quando è ora e non è potuto partire da solo (core/backup.js)
    function renderBackup() {
      const box = $("#dash-backup");
      const st = statoBackup();
      if (!st.daFare || backupNascosto()) { box.className = ""; box.innerHTML = ""; return; }
      const gg = giorniDa(st.ultimo);
      const quando = gg == null ? "Non hai ancora un backup dei tuoi dati." : `L'ultimo backup è di ${gg === 0 ? "oggi" : gg === 1 ? "ieri" : `${gg} giorni fa`}.`;
      const perche = st.motivo === "drive" ? "Collega Google Drive per salvarlo nella cartella GS Hub/Backup."
        : st.motivo === "errore" ? `Non è riuscito: ${st.errore}`
        : "Premi il pulsante per salvarlo su Drive: serve solo confermare l'accesso a Google.";
      box.className = "promemoria backup-avviso";
      box.innerHTML = `
        <span class="promemoria-icona">${ICONA_BACKUP}</span>
        <div class="promemoria-corpo">
          <div class="promemoria-titolo"><strong>Backup da fare</strong></div>
          <div class="text-small text-muted">${esc(quando)} ${esc(perche)} <a href="#/impostazioni?sezione=backup">Impostazioni</a></div>
        </div>
        <button type="button" class="btn btn-sm btn-primary backup-fai" ${st.inCorso ? "disabled" : ""}>${st.inCorso ? '<span class="dt-giro"></span> In corso…' : st.motivo === "drive" ? "Collega Drive e salva" : "Fai il backup"}</button>
        <button type="button" class="promemoria-chiudi" title="Nascondi fino a domani" aria-label="Nascondi fino a domani">${chiudi}</button>`;
      box.querySelector(".promemoria-chiudi").addEventListener("click", () => { nascondiBackup(); renderBackup(); });
      box.querySelector(".backup-fai").addEventListener("click", async () => {
        try { await backupOra(store, profilo); flash("Backup salvato su Drive.", "success"); }
        catch (err) { console.error(err); flash("Backup non riuscito: " + messaggioErrore(store, err), "error", 8000); }
      });
    }
    const smettiBackup = onBackup(renderBackup);

    function aggiornaTutto() { renderBackup(); renderPromemoria(); renderKpi(); renderOggi(); renderSettimana(); renderPratiche(); renderTodo(); renderCommesse(); }
    aggiornaTutto();
    return () => smettiBackup();
  },
};
