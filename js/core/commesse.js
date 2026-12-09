// Elenco commesse condiviso tra i moduli: users/{uid}/commesse/{chiave} = { nome }
export const COLL_COMMESSE = "commesse";
export const chiaveCommessa = (nome) => encodeURIComponent(nome.trim().toLowerCase()).replace(/\./g, "%2E");

export async function caricaCommesse(store) {
  try {
    const lista = await store.list(COLL_COMMESSE);
    return [...new Set(lista.map((c) => (c.nome || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
  } catch (e) {
    console.warn("Commesse non caricate", e);
    return [];
  }
}

export async function registraCommessa(store, nome) {
  nome = (nome || "").trim();
  if (!nome) return;
  try { await store.update(COLL_COMMESSE, chiaveCommessa(nome), { nome }); } catch (e) { console.warn(e); }
}

export const STATI = {
  attiva: { label: "Attiva", cls: "Label--success" },
  sospesa: { label: "Sospesa", cls: "Label--attention" },
  chiusa: { label: "Chiusa", cls: "Label--secondary" },
};

/** Tutte le commesse con i loro dettagli, ordinate per nome. */
export async function caricaCommesseComplete(store) {
  const lista = await store.list(COLL_COMMESSE);
  return lista.filter((c) => c.nome).sort((a, b) => a.nome.localeCompare(b.nome, "it"));
}

/**
 * Rinomina una commessa: sposta la scheda sulla nuova chiave e aggiorna
 * il nome nelle presenze e nei to-do che la usano.
 */
export async function rinominaCommessa(store, vecchia, dati) {
  const nuovaChiave = chiaveCommessa(dati.nome);
  const vecchiaChiave = chiaveCommessa(vecchia);
  await store.set(COLL_COMMESSE, nuovaChiave, dati);
  if (nuovaChiave !== vecchiaChiave) await store.remove(COLL_COMMESSE, vecchiaChiave);
  const stesso = (x) => (x || "").trim().toLowerCase() === vecchia.trim().toLowerCase();
  for (const coll of ["presenze", "todo"]) {
    const docs = await store.list(coll);
    for (const d of docs.filter((d) => stesso(d.commessa))) {
      await store.update(coll, d.id, { commessa: dati.nome });
    }
  }
  return nuovaChiave;
}
