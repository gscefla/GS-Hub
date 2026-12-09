// Configurazione Firebase (web app) del progetto gs-hub-2.
// Questi valori NON sono segreti: sono pensati per stare nel codice del browser.
// La protezione dei dati la fanno le regole del database (vedi database.rules.json).
// Con `databaseURL` l'app usa Realtime Database; senza, Firestore.
// Se imposti `firebaseConfig = null` l'app gira in "modalità locale" (dati solo nel browser).

export const firebaseConfig = {
  apiKey: "AIzaSyAoxO3daQHyUPXevVkhESxze0qdLSnHoTM",
  authDomain: "gs-hub-2.firebaseapp.com",
  databaseURL: "https://gs-hub-2-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "gs-hub-2",
  storageBucket: "gs-hub-2.firebasestorage.app",
  messagingSenderId: "727169711495",
  appId: "1:727169711495:web:7fe0661750d1938a7be722",
};
