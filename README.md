# GS Hub

Il mio assistente per il lavoro: web app personale pubblicata su GitHub Pages, con login Google e dati su Firebase Realtime Database.

**App:** https://gscefla.github.io/GS-Hub/ · **Versione attuale:** vedi `js/version.js` e le [release](https://github.com/gscefla/GS-Hub/releases).

## Funzioni

### Dashboard
- Pagina iniziale (anche cliccando il logo): monogramma, ruolo e i numeri principali: ore della settimana, del mese, saldo e giorni da compilare.
- **Registra oggi** con un tocco (8,25h, 7h, Come ieri), nuova attività con commessa e scadenza, nuova commessa.
- Questa settimana a colonne (un clic apre il giorno nel Timesheet), giorni da compilare, attività in scadenza, ore per commessa del mese.
- Riquadro **Richieste in sospeso**: lo stato si cambia da qui, i contatori aprono lo storico già filtrato.
- Promemoria in cima per le attività scadute, in scadenza oggi o domani (si nasconde fino al giorno dopo).
- **Chiusura del mese**: a cavallo della fine del mese un riquadro dice cosa manca per chiuderlo (giorni vuoti del Timesheet, report UTE, rimborsi km e ferie/permessi ancora da inviare), con il pulsante per sistemare ogni voce. Il **giorno di chiusura** si sceglie (fine mese oppure un giorno fisso, es. il 26: il periodo di dicembre va allora dal 27 novembre al 26 dicembre, e su quel periodo si controllano giorni, UTE e pratiche). Quando compare (da 0 a 5 giorni lavorativi prima della chiusura, fino a 1–15 giorni dopo) e cosa controlla si sceglie in Impostazioni → Chiusura del mese; "Genera" apre la finestra UTE già sul periodo. I report UTE generati si ricordano (collezione `ute`); "Già fatto" segna quello fatto fuori dall'app.

### Timesheet (presenze)
- Tabella del mese: ore (accetta `8`, `7,5`, `7:30`), tipo (Ufficio, Smart working, Trasferta, Permesso, Ferie, Malattia, Festivo), commessa e note. Salvataggio automatico a ogni modifica.
- **Compilazione rapida** (nel mese corrente): "Copia la settimana scorsa" sui giorni feriali vuoti, "Oggi come …" e il pulsante "Come lun 7" sui giorni vuoti, con un solo Annulla per tutta l'operazione.
- Mappa stile "contributi" di GitHub, in vista annuale o mensile, con le settimane (W01…W53); il giorno scelto si evidenzia nella tabella.
- Statistiche del mese e riepilogo dell'anno: ore, giorni lavorati, media, ore previste (dalle ore giornaliere del profilo, dal primo giorno registrato), saldo, ferie, malattia.
- Festività nazionali italiane calcolate in automatico (Pasquetta compresa).
- Il mese guardato resta nell'indirizzo (`?m=AAAA-MM`): Indietro e ricarica tornano lì.
- **CSV** del mese (separatore `;`, si apre bene in Excel italiano).
- **UTE**: report delle ore per l'azienda in formato `.xls`, per un periodo Dal/Al, scaricato e salvato su Drive in `GS Hub/Timesheet/UTE` con nome `AAAA_MM_COGNOME_NOME_UTE.xls`. Contiene solo i giorni lavorati (niente ferie, malattia, festivi): commessa → Progetto, note → DescrizioneProgetto, ore in smart working anche nella colonna "ORE Smart working". Il formato viene dal modello aziendale (`js/core/ute-modello.js`, rigenerabile con `tools/ute-modello.py`).

### To-do
- Attività raggruppate per commessa (più il gruppo "Senza commessa"), con scadenza facoltativa.
- Aggiunta rapida dentro ogni gruppo, modifica in linea (matita, doppio clic o clic sulla scadenza), schede Aperte / Con scadenza / Completate e ricerca.
- Il numero di attività scadute o in scadenza compare accanto a To-do nel menu (su telefono un pallino sul logo).

### Commesse
- Scheda per ogni commessa: codice, cliente, stato, referente, contatti, note, allegati, attività aperte e riepilogo ore.
- Allegati come link oppure caricati su **Google Drive** nella cartella `GS Hub/<commessa>` (permesso `drive.file`: l'app vede solo i file che ha creato). Eliminando un allegato il file va nel cestino di Drive.
- Rinominare una commessa aggiorna anche presenze, to-do e storico dei rimborsi collegati, e tiene la cartella su Drive.
- **Suggerimenti**: in tutti i campi commessa (Timesheet, Dashboard, To-do, Rimborso km) si cerca sia nel codice sia nel cliente; scegliendo "codice · cliente" il campo riceve il codice. Ovunque compaia un codice, accanto si vede il cliente.

### Richieste
Una pagina con due schede: **Rimborso km** (`#/richieste/km`) e **Ferie e Permessi** (`#/richieste/ferie`), ognuna con il numero di pratiche in sospeso. I vecchi indirizzi `#/rimborsi` portano alla scheda Rimborso km.

#### Rimborso km
- Compila il modulo aziendale di rimborso km (`assets/ETI_Matrice_pdl_km_rev9.pdf`, 2 pagine) e aggiunge una pagina per ogni ricevuta Telepass (screenshot o PDF) e, in fondo, un riepilogo in stile scontrino. La firma usa il carattere Homemade Apple (Apache 2.0, `assets/fonts/`) incorporato con fontkit (MIT): il risultato è un unico PDF da scaricare e allegare alla mail.
- Km andata e ritorno scritti come "240 (120+120)", commessa scelta tra quelle salvate, altre spese con un importo per ricevuta.
- Il PDF si genera nel browser con [pdf-lib](https://pdf-lib.js.org) (MIT, in `js/vendor/`) e si salva su Drive in `GS Hub/Richieste/Rimborso km/<data> <ditta>`, insieme alle ricevute con lo stesso nome numerato.

#### Ferie e Permessi
- Compila entrambe le copie del modulo di richiesta ferie / modifica orario di lavoro (`assets/RICHIESTA_FERIE_ver10_compilabile.pdf`): reparto, data, nome, ferie (dal/al) oppure permesso (ingresso, uscita, assenza: nel modulo è la casella "modifica orario"), motivo e firma del richiedente scritta a mano. Esito e firme di responsabile e direzione restano vuoti.
- Riepilogo in testo semplice da copiare. Il PDF si salva su Drive in `GS Hub/Richieste/Ferie e Permessi`. File: `COGNOME_RICHIESTA_FERIE_AAAAMMGG_1.pdf` / `COGNOME_PERMESSO_AAAAMMGG_1.pdf`.
- Nei moduli il nome è sempre scritto "Cognome Nome".

#### Storico e stato delle pratiche
- Ogni pratica ha uno stato modificabile (da inviare, inviata, approvata, pagata per i rimborsi, rifiutata), con la data del cambio, il conteggio di quelle in sospeso e il filtro Tutte / In sospeso.
- Toccando una pratica si apre il dettaglio in sola lettura (a tutto schermo su telefono): dati, PDF generato (Scarica / Apri su Drive), ricevute con anteprima, "Copia riepilogo", cambio di stato ed Elimina. L'icona copia crea una nuova pratica con gli stessi dati; per le richieste vecchie senza PDF c'è "Rigenera PDF". Eliminando una pratica i file vanno nel cestino di Drive allo scadere dell'Annulla.
- **Svuota campi** riporta il modulo vuoto.
- Quando una richiesta di **ferie** passa ad "Approvata", i giorni lavorativi del periodo (esclusi weekend e festivi) vengono segnati come Ferie nel Timesheet; i giorni già compilati restano come sono. Se lo stato torna indietro o la richiesta viene eliminata, si tolgono solo i giorni messi dalla richiesta e non modificati a mano.

### Profilo
Si apre toccando il monogramma (in alto a destra o in Dashboard); non sta nel menu.
- Dati personali e di lavoro.
- Monogramma con le iniziali di nome e cognome, con il **colore** scelto tra 13 tinte.
- Il pulsante **Esci** è in fondo alla pagina: toglie dal dispositivo la copia dei dati e la coda delle modifiche, con un avviso se ci sono modifiche non ancora inviate.

### Impostazioni
Nel menu, dal 1.38.0 (prima erano nel Profilo). Ogni riquadro si salva da solo; i vecchi link `#/profilo?sezione=…` portano qui.
- **Orario**: ore standard giornaliere (usate dal Timesheet).
- **Aspetto**: tema Grafite Dark (predefinito) oppure Light. La scelta vale sul dispositivo. Lo stile Classico è stato tolto nella 1.15.0 (resta nel branch `classico-1.12.2`).
- **Google Drive**: Collega, Apri cartella, Scollega. L'accesso resta salvato sul dispositivo e, quando scade, si rinnova da solo al primo clic che usa Drive (se il rinnovo silenzioso non riesce, compare la finestra normale di Google).
- **Chiusura del mese**: quando compare il promemoria in Dashboard e cosa controlla (vedi sopra).
- **Backup dei dati**: copia automatica di tutti i dati nella cartella GS Hub/Backup di Drive (ogni quanto, quante copie), Fai il backup ora e Ripristina.

### In tutta l'app
- **Ricerca rapida** (Ctrl+K, o la lente su telefono): commesse (anche referente, contatti, allegati, note), to-do, rimborsi, richieste e date come `12/11`; spiega sotto ogni risultato perché è stato trovato.
- **Annulla** dopo eliminazioni e modifiche (to-do, giorni del Timesheet, pratiche, allegati); se nel frattempo hai cambiato pagina, la pagina si aggiorna. Solo l'eliminazione di una commessa intera chiede conferma.
- **Bozze**: Rimborso km (ricevute comprese), Ferie e Permessi e scheda commessa restano sul dispositivo finché non generi il PDF, salvi, premi Svuota campi o Annulla, anche se cambi pagina o chiudi l'app. Si scartano dopo 30 giorni e all'uscita.
- **Offline**: l'app si apre anche senza rete; i dati restano in una copia locale (IndexedDB) e le modifiche fatte senza rete partono da sole quando torna la connessione. L'indicatore in basso nel menu (o la pillola su telefono) mostra Sincronizzato / Sincronizzazione / Offline, anche per i caricamenti su Drive.
- **Navigazione**: il tasto Indietro (o il gesto del telefono) chiude prima i popup aperti; le pagine nuove si aprono dall'alto e Indietro/Avanti tornano al punto di scorrimento. I parametri dei link (`?g=`, `?filtro=`, `?vedi=`) si tolgono dall'indirizzo dopo l'uso, e un link a un elemento eliminato mostra un avviso.
- **Smartphone**: menu che si apre toccando il logo, Timesheet e To-do impaginate per lo schermo del telefono, installabile sulla schermata Home (icona, `manifest.webmanifest`, schermo intero). Su computer le pagine hanno larghezze uniformi e il menu è laterale.

## Struttura

```
index.html                 pagina unica (intestazione, menu, contenuto, footer con versione)
manifest.webmanifest       dati per l'installazione come app
sw.js                      service worker: l'app si apre anche senza rete; cache dell'app per versione e cache
                           dei file fissi (librerie, PDF, caratteri) che si riscarica solo se cambiano
icons/                     icone per la schermata Home
assets/                    PDF modello (rimborso km, ferie) e caratteri (Inter, firma)
css/app.css                struttura e componenti (nati in stile GitHub/Primer)
css/tema-grafite.css       tema Grafite: colori, font, impaginazione; Dark predefinito, Light da Impostazioni → Aspetto
js/version.js              numero di versione mostrato in fondo alla pagina
js/firebase-config.js      configurazione web Firebase (pubblica)
js/app.js                  avvio, login, menu e routing (#/modulo)
js/core/store.js           accesso ai dati: Realtime Database oppure localStorage (modalità locale)
js/core/offline.js         copia locale in IndexedDB e coda delle modifiche fatte senza rete
js/core/memoria.js         memoria breve delle letture: richieste uguali = una sola lettura dal database
js/core/stato-sync.js      indicatore Sincronizzato / Sincronizzazione / Offline
js/core/ui.js              helper comuni (messaggi, tasto Annulla, icone, monogramma)
js/core/navigazione.js     popup legati al tasto Indietro, scorrimento, parametri dell'indirizzo
js/core/ricerca.js         ricerca rapida (Ctrl+K)
js/core/bozze.js           bozze dei moduli sul dispositivo (IndexedDB)
js/core/commesse.js        elenco e anagrafica commesse condivisi tra i moduli
js/core/suggerimenti-commesse.js  suggerimenti nei campi commessa (codice e cliente)
js/core/profilo.js         campi e lettura del profilo, colori del monogramma
js/core/promemoria.js      scadenze delle to-do (Dashboard e numero nel menu)
js/core/chiusura.js        chiusura del mese: quando mostrarla e cosa manca
js/core/pratiche.js        stato di rimborsi e richieste (da inviare → inviata → …)
js/core/ferie-timesheet.js ferie approvate segnate nel Timesheet
js/core/rimborso-pdf.js, richiesta-pdf.js, firma.js   generazione dei PDF
js/core/dettaglio.js, dettaglio-pratiche.js           dettaglio in sola lettura delle pratiche
js/core/ute.js, ute-dialogo.js, ute-modello.js        report UTE (.xls) dal Timesheet
js/core/drive.js           caricamento, cestino e accesso a Google Drive
js/modules/*.js            moduli: dashboard, presenze (Timesheet), todo, commesse, richieste (con rimborsi e ferie), impostazioni, profilo
js/vendor/                 pdf-lib e fontkit (librerie esterne)
database.rules.json        regole di sicurezza di Realtime Database
tools/versione.py          cambia versione, cache-busting e elenco file del service worker
tools/ute-modello.py       rigenera js/core/ute-modello.js dal modello UTE aziendale (.xls, non nel repo)
```

Niente build, niente npm: HTML + JavaScript moderno, Firebase 13 caricato dal CDN ufficiale.
I dati di ogni utente stanno in `users/{uid}/<collezione>/{id}`.

### Aggiungere un modulo
1. Crea `js/modules/<nome>.js` che esporta `{ id, title, icon, render(container, ctx) }` (`ctx` contiene `store`, `user`, `profilo`; `nelMenu: false` lo tiene fuori dal menu, `sottopagine` aggiunge voci alla ricerca).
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
- Ogni modifica pubblicata aggiorna la versione con `python3 tools/versione.py X.Y.Z`: scrive `js/version.js` (mostrata in fondo alla pagina) e aggiunge `?v=X.Y.Z` a CSS e moduli JS in `index.html`, così i browser non usano file vecchi dalla cache. Le release con tag `vX.Y.Z` si creano a parte, quando serve, con il changelog delle versioni uscite dall'ultima release.
