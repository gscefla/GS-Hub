// Collegamento Richieste → Timesheet: quando una richiesta di ferie viene approvata,
// i suoi giorni lavorativi (niente weekend e festivi) vengono segnati come "ferie" nel Timesheet.
// - I giorni già compilati restano come sono.
// - Ogni giorno segnato porta daRichiesta = id della richiesta: se lo stato torna indietro
//   o la richiesta viene eliminata, si tolgono solo quei giorni (e solo se non sono stati modificati a mano;
//   il Timesheet riscrive il giorno senza daRichiesta quando lo salvi).

import { iso, festivita, isWeekend, recordVuoto } from "../modules/presenze.js";

const COLL = "presenze";
const MAX_GIORNI = 120; // limite di sicurezza contro date sbagliate

const daIso = (s) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };

/** Giorni lavorativi (lun–ven, esclusi i festivi) tra dal e al compresi. */
export function giorniLavorativi(dal, al) {
  if (!dal) return [];
  const fine = daIso(al && al >= dal ? al : dal);
  const out = [];
  for (let d = daIso(dal), n = 0; d <= fine && n < MAX_GIORNI; d.setDate(d.getDate() + 1), n++) {
    const k = iso(d);
    if (!isWeekend(d) && !festivita(d.getFullYear())[k]) out.push(k);
  }
  return out;
}

// Legge in una volta sola i giorni del Timesheet tra il primo e l'ultimo dell'elenco: { "AAAA-MM-GG": record }
async function giorniSalvati(store, giorni) {
  if (!giorni.length) return {};
  const ord = [...giorni].sort();
  const lista = await store.listRange(COLL, "data", ord[0], ord[ord.length - 1]);
  return Object.fromEntries(lista.map((r) => [r.id, r]));
}

/** Segna come ferie i giorni liberi della richiesta. Ritorna { segnati, compilati }. */
export async function segnaFerie(store, richiesta) {
  const segnati = [], compilati = [];
  const giorni = giorniLavorativi(richiesta.ferieDal, richiesta.ferieAl);
  const salvati = await giorniSalvati(store, giorni);
  for (const g of giorni) {
    const r = salvati[g];
    if (r && r.daRichiesta === richiesta.id) { segnati.push(g); continue; }
    if (!recordVuoto(r)) { compilati.push(g); continue; }
    // una scrittura alla volta: la copia offline di una collezione si aggiorna in sequenza
    await store.set(COLL, g, { data: g, ore: 0, tipo: "ferie", commessa: "", note: "Ferie (richiesta approvata)", daRichiesta: richiesta.id });
    segnati.push(g);
  }
  return { segnati, compilati };
}

/** Toglie dal Timesheet i giorni messi da questa richiesta e non toccati dopo. Ritorna quanti. */
export async function togliFerie(store, richiesta) {
  const giorni = richiesta.giorniFerie?.length ? richiesta.giorniFerie : giorniLavorativi(richiesta.ferieDal, richiesta.ferieAl);
  const salvati = await giorniSalvati(store, giorni);
  let tolti = 0;
  for (const g of giorni) {
    const r = salvati[g];
    if (r && r.daRichiesta === richiesta.id && r.tipo === "ferie") { await store.remove(COLL, g); tolti++; }
  }
  return tolti;
}

const giorni = (n) => (n === 1 ? "1 giorno" : `${n} giorni`);

/** Da chiamare dopo un cambio di stato: segna o toglie le ferie e salva l'elenco dei giorni nella richiesta. */
export async function allineaFerie(store, coll, voce, statoPrima) {
  if (voce.tipo !== "ferie") return null;
  const ora = voce.stato === "approvata", prima = statoPrima === "approvata";
  if (ora && !prima) {
    const { segnati, compilati } = await segnaFerie(store, voce);
    voce.giorniFerie = segnati;
    await store.update(coll, voce.id, { giorniFerie: segnati });
    return `Timesheet: ${giorni(segnati.length)} segnati come ferie`
      + (compilati.length ? ` (${giorni(compilati.length)} già compilat${compilati.length === 1 ? "o" : "i"}, lasciat${compilati.length === 1 ? "o" : "i"} com'${compilati.length === 1 ? "è" : "erano"}).` : ".");
  }
  if (!ora && prima) {
    const tolti = await togliFerie(store, voce);
    voce.giorniFerie = [];
    await store.update(coll, voce.id, { giorniFerie: [] });
    return `Timesheet: ${tolti ? `${giorni(tolti)} di ferie tolt${tolti === 1 ? "o" : "i"}` : "nessun giorno da togliere"}.`;
  }
  return null;
}
