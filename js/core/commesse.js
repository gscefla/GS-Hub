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
  try { await store.set(COLL_COMMESSE, chiaveCommessa(nome), { nome }); } catch (e) { console.warn(e); }
}
