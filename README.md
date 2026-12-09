# GS Hub

Il mio assistente per il lavoro: web app personale pubblicata su GitHub Pages con dati su Firebase.
Primo modulo: **Presenze** (ore lavorate giorno per giorno). In arrivo: trasferte, avanzamento progetti, rimborsi spese, rimborsi chilometrici.

## Struttura

```
index.html               pagina unica (header, menu moduli, contenuto)
css/app.css              stile ispirato a GitHub (Primer), chiaro e scuro automatici
js/firebase-config.js    configurazione Firebase (da compilare)
js/app.js                avvio, login, menu e routing (#/modulo)
js/core/store.js         accesso ai dati (Firebase oppure localStorage)
js/core/ui.js            helper comuni (messaggi, icone)
js/modules/presenze.js   modulo Presenze
firestore.rules          regole di sicurezza del database
```

Niente build, niente npm: HTML + JavaScript moderno, Firebase caricato dal CDN ufficiale.

### Aggiungere un modulo
1. Crea `js/modules/<nome>.js` che esporta `{ id, title, icon, render(container, { store, user }) }`.
2. Importalo in `js/app.js` e aggiungilo a `MODULES`.
3. Salva i dati con `store.set("<collezione>", id, dati)`: finiscono in `users/{uid}/<collezione>/{id}`.

## Provarla in locale
Serve un piccolo server (i moduli JS non funzionano aprendo il file con doppio clic):

```
cd gestionale
python3 -m http.server 8000
```
Poi apri http://localhost:8000. Finché `firebaseConfig` è `null` l'app usa la **modalità locale** (dati solo nel browser).

## Database: Realtime Database (scelta attuale)
Se in `js/firebase-config.js` c'è `databaseURL`, l'app usa **Realtime Database** con le regole di `database.rules.json`;
senza `databaseURL` usa Firestore (`firestore.rules`). Nel dicembre 2026 la pubblicazione delle regole Firestore
falliva con "Request contains an invalid argument" su progetti nuovi, per questo si usa Realtime Database.

## Collegare Firebase
1. Vai su https://console.firebase.google.com e crea un progetto.
2. **Authentication** → Inizia → Metodo di accesso → abilita **Google**.
3. **Firestore Database** → Crea database (modalità produzione, regione europea es. `eur3`).
4. Firestore → scheda **Regole** → incolla il contenuto di `firestore.rules` → Pubblica.
5. ⚙ **Impostazioni progetto** → Generali → "Le tue app" → icona `</>` (App web) → registra l'app.
   Copia l'oggetto `firebaseConfig` mostrato e incollalo in `js/firebase-config.js`.
   Non sono dati segreti: non servono password né chiavi private.
6. Authentication → Impostazioni → **Domini autorizzati** → aggiungi `<tuo-utente>.github.io`.

### Pubblicare le regole da riga di comando (alternativa alla Console)
Serve Node.js (https://nodejs.org, versione LTS). Dalla cartella del repository:
```
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules
```
Il progetto (`gs-hub-c4596`) è già impostato in `.firebaserc`.

## Pubblicare su GitHub Pages
1. Crea un repository e carica il contenuto di questa cartella.
2. Repository → Settings → Pages → Source: *Deploy from a branch* → `main` / root.
3. L'app sarà su `https://<tuo-utente>.github.io/<repository>/`.

## Modulo Presenze
- Tabella del mese: ore (accetta `8`, `7,5`, `7:30`), tipo (Ufficio, Smart working, Trasferta, Permesso, Ferie, Malattia, Festivo), note. Salvataggio automatico a ogni modifica.
- Box "Oggi" per l'inserimento rapido.
- Mappa annuale stile "contributi" di GitHub: clic su un giorno per aprirlo.
- Statistiche: ore, giorni lavorati, media, ore previste (8h nei giorni feriali, dal primo giorno registrato), saldo.
- Festività nazionali italiane calcolate in automatico (Pasquetta compresa).
- Esportazione CSV del mese (separatore `;`, si apre bene in Excel italiano).
