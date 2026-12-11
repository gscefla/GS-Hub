# GS Hub

Il mio assistente per il lavoro: web app personale pubblicata su GitHub Pages, con login Google e dati su Firebase Realtime Database.

**App:** https://gscefla.github.io/GS-Hub/ · **Versione attuale:** vedi `js/version.js` e le [release](https://github.com/gscefla/GS-Hub/releases).

## Moduli

### Dashboard
- Pagina iniziale (anche cliccando il logo): monogramma, ruolo, ore di oggi, settimana, mese e saldo.
- Azioni veloci: registra le ore di oggi (8,25h, 7h, Come ieri), nuova attività con commessa e scadenza, nuova commessa.
- Settimana a colonne, giorni da compilare, attività in scadenza, ore per commessa del mese.

### Timesheet (presenze)
- Tabella del mese: ore (accetta `8`, `7,5`, `7:30`), tipo (Ufficio, Smart working, Trasferta, Permesso, Ferie, Malattia, Festivo), commessa e note. Salvataggio automatico a ogni modifica.
- Box **Oggi** per l'inserimento rapido, con suggerimento delle commesse già usate.
- Mappa stile "contributi" di GitHub, in vista annuale o mensile, con le settimane (W01…W53).
- Statistiche del mese e riepilogo dell'anno: ore, giorni lavorati, media, ore previste (dalle ore giornaliere del profilo, dal primo giorno registrato), saldo, ferie, malattia.
- Festività nazionali italiane calcolate in automatico (Pasquetta compresa).
- Esportazione CSV del mese (separatore `;`, si apre bene in Excel italiano).

### To-do
- Attività raggruppate per commessa (più il gruppo "Senza commessa"), con scadenza facoltativa.
- Aggiunta rapida dentro ogni gruppo, modifica in linea (matita, doppio clic o clic sulla scadenza), schede Aperte/Completate e ricerca.

### Commesse
- Scheda per ogni commessa: stato, referente, contatti, note, allegati, attività aperte e riepilogo ore.
- Allegati come link oppure caricati su **Google Drive** nella cartella `GS Hub/<commessa>` (permesso `drive.file`: l'app vede solo i file che ha creato). Eliminando un allegato il file va nel cestino di Drive.
- Rinominare una commessa aggiorna anche presenze e to-do collegate.

### Richieste
Una pagina con due schede: **Rimborso km** (`#/richieste/km`) e **Ferie e Permessi** (`#/richieste/ferie`), ognuna con il numero di pratiche in sospeso. I vecchi indirizzi `#/rimborsi` portano alla scheda Rimborso km.

#### Rimborso km
- Compila il modulo aziendale di rimborso km (`assets/ETI_Matrice_pdl_km_rev9.pdf`, 2 pagine) e aggiunge una pagina per ogni ricevuta Telepass (screenshot o PDF) e, in fondo, un riepilogo in stile scontrino. La firma usa il carattere Homemade Apple (Apache 2.0, `assets/fonts/`) incorporato con fontkit (MIT): il risultato è un unico PDF da scaricare e allegare alla mail.
- Km andata e ritorno scritti come "240 (120+120)", commessa scelta tra quelle salvate, altre spese con un importo per ricevuta.
- Il PDF si genera nel browser con [pdf-lib](https://pdf-lib.js.org) (MIT, in `js/vendor/`); le ricevute non vengono salvate, resta solo lo storico dei dati.

#### Ferie e Permessi
- Compila entrambe le copie del modulo di richiesta ferie / modifica orario di lavoro (`assets/RICHIESTA_FERIE_ver10_compilabile.pdf`): reparto, data, nome, ferie (dal/al) oppure permesso (ingresso, uscita, assenza: nel modulo è la casella "modifica orario"), motivo e firma del richiedente scritta a mano. Esito e firme di responsabile e direzione restano vuoti.
- Riepilogo in testo semplice da copiare e storico delle richieste generate. File: `COGNOME_RICHIESTA_FERIE_AAAAMMGG_1.pdf` / `COGNOME_PERMESSO_AAAAMMGG_1.pdf`.
- Nei moduli il nome è sempre scritto "Cognome Nome".

### Suggerimenti commesse
- In tutti i campi commessa (Timesheet, Dashboard, To-do, Rimborso km) i suggerimenti cercano sia nel codice sia nel cliente: scrivendo una parte del nome del cliente compare "codice · cliente", e scegliendolo il campo riceve il codice. Ovunque compaia un codice (campi, To-do, Dashboard, storico rimborsi) accanto si vede il cliente.

### Stato delle pratiche
- Nello storico di Rimborso km e Richieste ogni pratica ha uno stato modificabile (da inviare, inviata, approvata, pagata per i rimborsi, rifiutata), con la data del cambio, il conteggio di quelle in sospeso e il filtro Tutte / In sospeso. La Dashboard mostra il riquadro "Richieste in sospeso". Lo stato si cambia anche dalla Dashboard e dal dettaglio (con Annulla quando una pratica esce dal riquadro).
- Toccando una pratica dello storico si apre il dettaglio in sola lettura (a tutto schermo su telefono): dati, PDF generato (Scarica / Apri su Drive), ricevute con anteprima e "Copia riepilogo". PDF e ricevute si salvano su Google Drive in `GS Hub/Rimborsi km/<data> <ditta>` e `GS Hub/Richieste`. L'icona copia crea una nuova pratica con gli stessi dati; per le richieste vecchie senza PDF c'è "Rigenera PDF". Eliminando una pratica i file vanno nel cestino di Drive allo scadere dell'Annulla.
- Quando una richiesta di **ferie** passa ad "Approvata", i giorni lavorativi del periodo (esclusi weekend e festivi) vengono segnati come Ferie nel Timesheet; i giorni già compilati restano come sono. Se lo stato torna indietro o la richiesta viene eliminata, si tolgono solo i giorni messi dalla richiesta e non modificati a mano.

### Profilo
- **Aspetto**: tema Grafite Dark (predefinito) oppure Light, dal Profilo. La scelta vale sul dispositivo. Lo stile Classico è stato tolto nella 1.15.0 (resta nel branch `classico-1.12.2`).
- Dati personali e di lavoro, ore standard giornaliere (usate dal Timesheet).
- Monogramma con le iniziali di nome e cognome. Il pulsante **Esci** è in fondo a questa pagina.

### Smartphone
- Menu a scomparsa (☰), Timesheet e To-do impaginate per lo schermo del telefono.
- Installabile sulla schermata Home (icona, `manifest.webmanifest`, modalità a schermo intero).

## Struttura

```
index.html                 pagina unica (intestazione, menu, contenuto, footer con versione)
manifest.webmanifest       dati per l'installazione come app
sw.js                      service worker: l'app si apre anche senza rete; cache dell'app per versione e cache
                           dei file fissi (librerie, PDF, caratteri) che si riscarica solo se cambiano
icons/                     icone per la schermata Home
assets/                    PDF modello (rimborso km, ferie) e caratteri (Inter, firma)
css/app.css                struttura e componenti (nati in stile GitHub/Primer)
css/tema-grafite.css       tema Grafite: colori, font, impaginazione; Dark predefinito, Light da Profilo → Aspetto
js/version.js              numero di versione mostrato in fondo alla pagina
js/firebase-config.js      configurazione web Firebase (pubblica)
js/app.js                  avvio, login, menu e routing (#/modulo)
js/core/store.js           accesso ai dati: Realtime Database oppure localStorage (modalità locale)
js/core/offline.js         copia locale in IndexedDB e coda delle modifiche fatte senza rete
js/core/memoria.js         memoria breve delle letture: richieste uguali = una sola lettura dal database
js/core/stato-sync.js      indicatore Sincronizzato / Sincronizzazione / Offline
js/core/ui.js              helper comuni (messaggi, tasto Annulla, icone, monogramma)
js/core/commesse.js        elenco e anagrafica commesse condivisi tra i moduli
js/core/suggerimenti-commesse.js  suggerimenti nei campi commessa (codice e cliente)
js/core/profilo.js         campi e lettura del profilo, colori del monogramma
js/core/promemoria.js      scadenze delle to-do (Dashboard e numero nel menu)
js/core/pratiche.js        stato di rimborsi e richieste (da inviare → inviata → …)
js/core/ferie-timesheet.js ferie approvate segnate nel Timesheet
js/core/rimborso-pdf.js, richiesta-pdf.js, firma.js   generazione dei PDF
js/core/drive.js           caricamento e cestino su Google Drive
js/modules/*.js            moduli: dashboard, presenze (Timesheet), todo, commesse, rimborsi, richieste, profilo
js/vendor/                 pdf-lib e fontkit (librerie esterne)
database.rules.json        regole di sicurezza di Realtime Database
tools/versione.py          cambia versione, cache-busting e elenco file del service worker
```

Niente build, niente npm: HTML + JavaScript moderno, Firebase 13 caricato dal CDN ufficiale.
I dati di ogni utente stanno in `users/{uid}/<collezione>/{id}`.

### Aggiungere un modulo
1. Crea `js/modules/<nome>.js` che esporta `{ id, title, icon, render(container, ctx) }` (`ctx` contiene `store`, `user`, `profilo`).
2. Importalo in `js/app.js` e aggiungilo a `MODULES`.
3. Salva i dati con `store.set("<collezione>", id, dati)` oppure `store.update(...)` per unire i campi.

## Provarla in locale
Serve un piccolo server (i moduli JS non funzionano aprendo il file con doppio clic):

```
python3 -m http.server 8000
```
Poi apri http://localhost:8000. Se `firebaseConfig` è `null` l'app usa la **modalità locale** (dati solo nel browser).

## Configurazione Firebase (progetto `gs-hub-2`)
1. **Authentication** → Metodo di accesso → **Google** abilitato. In Impostazioni → Domini autorizzati c'è `gscefla.github.io`.
2. **Realtime Database** (regione `europe-west1`) → scheda Regole → contenuto di `database.rules.json` → Pubblica.
3. ⚙ Impostazioni progetto → App web → copia `firebaseConfig` (compreso `databaseURL`) in `js/firebase-config.js`. Non sono dati segreti.
4. Per gli allegati: in Google Cloud Console, progetto `gs-hub-2`, abilita **Google Drive API**.

Si usa Realtime Database perché nel dicembre 2026 la pubblicazione delle regole Firestore falliva
con "Request contains an invalid argument"; il codice Firestore è stato tolto nella 1.19.1.
Firebase Storage non è usato perché richiede il piano a pagamento: i file vanno su Google Drive.

## Pubblicazione
- GitHub Pages pubblica il branch `main` (cartella principale): ogni push è online in un paio di minuti.
- Ogni modifica pubblicata aggiorna la versione con `python3 tools/versione.py X.Y.Z`: scrive `js/version.js` (mostrata in fondo alla pagina) e aggiunge `?v=X.Y.Z` a CSS e moduli JS in `index.html`, così i browser non usano file vecchi dalla cache. Le release con tag `vX.Y.Z` si creano a parte, quando serve.
