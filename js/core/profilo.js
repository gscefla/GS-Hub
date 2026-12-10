// Profilo utente: users/{uid}/profilo/dati
// Campi standard per ora; si potranno cambiare in futuro.

export const COLL_PROFILO = "profilo";
export const ID_PROFILO = "dati";

export const CAMPI_PROFILO = [
  { sezione: "Dati personali" },
  { id: "nome", label: "Nome" },
  { id: "cognome", label: "Cognome" },
  { id: "email", label: "Email", type: "email" },
  { id: "telefono", label: "Telefono", type: "tel" },
  { id: "codiceFiscale", label: "Codice fiscale", upper: true },
  { sezione: "Lavoro" },
  { id: "azienda", label: "Azienda" },
  { id: "ruolo", label: "Ruolo" },
  { id: "reparto", label: "Reparto" },
  { id: "matricola", label: "Matricola" },
  { id: "sede", label: "Sede di lavoro" },
  { id: "responsabile", label: "Responsabile" },
  { sezione: "Orario" },
  { id: "oreGiornaliere", label: "Ore standard giornaliere", type: "number", step: "0.25", min: "0", max: "24", nota: "Usate per calcolare ore previste e saldo nel Timesheet." },
];

export const ORE_DEFAULT = 8;

// Unisce i dati salvati con quelli dell'account Google (nome/email) come valori iniziali.
export async function caricaProfilo(store, user) {
  let salvato = {};
  try {
    const lista = await store.list(COLL_PROFILO);
    salvato = lista.find((d) => d.id === ID_PROFILO) || {};
  } catch (e) { console.warn("Profilo non caricato", e); }
  const [nomeG = "", ...resto] = String(user?.name || "").trim().split(/\s+/);
  return {
    nome: nomeG, cognome: resto.join(" "), email: user?.email || "",
    oreGiornaliere: ORE_DEFAULT,
    ...salvato,
  };
}

export function nomeCompleto(profilo, user) {
  const n = [profilo?.nome, profilo?.cognome].filter(Boolean).join(" ").trim();
  return n || user?.name || "Utente";
}

/** Nome come va scritto nei moduli (rimborso km, richieste): sempre "Cognome Nome". */
export function nomeModuli(profilo) {
  return [profilo?.cognome, profilo?.nome].filter(Boolean).join(" ").trim();
}

export function oreStandard(profilo) {
  const o = Number(profilo?.oreGiornaliere);
  return o > 0 && o <= 24 ? o : ORE_DEFAULT;
}

/* Colori del monogramma (dal 1.16.0), scelti nel Profilo e salvati in profilo.colore.
   Toni smorzati in sintonia con Grafite: ognuno ha una sfumatura chiara (c1) e il colore pieno (c2),
   abbastanza scuro da tenere leggibili le iniziali bianche sia in Dark sia in Light. */
export const COLORI_MONOGRAMMA = [
  { id: "fiordaliso", nome: "Fiordaliso", c1: "#93a6ff", c2: "#5d72f2" },
  { id: "indaco", nome: "Indaco", c1: "#ada3ff", c2: "#6c5ce7" },
  { id: "lilla", nome: "Lilla", c1: "#cfaef9", c2: "#8f5fe0" },
  { id: "orchidea", nome: "Orchidea", c1: "#eba6dc", c2: "#b4519c" },
  { id: "rosa", nome: "Rosa antico", c1: "#f5a8bb", c2: "#cc5577" },
  { id: "corallo", nome: "Corallo", c1: "#f7ae98", c2: "#d4603f" },
  { id: "ambra", nome: "Ambra", c1: "#f0c987", c2: "#b97a18" },
  { id: "oliva", nome: "Oliva", c1: "#c9d48c", c2: "#7c8c2a" },
  { id: "verde", nome: "Verde Grafite", c1: "#7ad9a1", c2: "#2f9e62" },
  { id: "acqua", nome: "Acqua", c1: "#83d8cd", c2: "#1d8d81" },
  { id: "cielo", nome: "Cielo", c1: "#93cff5", c2: "#2b86c9" },
  { id: "ardesia", nome: "Ardesia", c1: "#aeb4c2", c2: "#5b6273" },
  { id: "grafite", nome: "Grafite", c1: "#7a7c86", c2: "#33353c" },
];

export function coloreMonogramma(id) {
  return COLORI_MONOGRAMMA.find((c) => c.id === id) || COLORI_MONOGRAMMA[0];
}

/** Applica il colore a tutti i monogrammi della pagina (variabili --mono-1 / --mono-2 su <html>). */
export function applicaColoreMonogramma(id) {
  const c = coloreMonogramma(id);
  const st = document.documentElement.style;
  st.setProperty("--mono-1", c.c1);
  st.setProperty("--mono-2", c.c2);
}
