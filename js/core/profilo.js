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
