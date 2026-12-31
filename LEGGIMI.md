# Pista / Sequenze

Generatore di sequenze di allenamento. Il disegno delle sequenze non è incluso.

- `motore/`: catalogo, regole e ricerca. Non dipende dall'app: per usarlo altrove basta questa cartella (`import { genera } from './motore/index.js'`). `catalogo.json` serve a chi non usa JavaScript.
- `index.html`, `app.js`, `stile.css`: l'app per telefono.
- `sw.js`, `manifest.webmanifest`, `icone/`: installazione e uso offline.
- `catalogo-da-validare.md`: tutte le varianti in tabella, con le scelte da confermare.

## Provarla sul computer

Aprire `index.html` con un doppio clic non basta. Dalla cartella:

    python3 -m http.server 8000

e poi http://localhost:8000 nel browser.

## Modificarla

1. Livelli, uscite e pesi dei tag (`fili`, `fluidita`) stanno in `motore/catalogo.js`.
2. `node strumenti/esporta-catalogo.mjs` aggiorna le tabelle, `npm test` controlla il motore.
3. Aumentare `VERSIONE` in `sw.js`, altrimenti i telefoni tengono la versione vecchia.

## Come sceglie

Il motore calcola prima quali strade portano a una sequenza completa, quindi se una sequenza esiste la trova. Con un obiettivo o un focus ne crea 300, dà un punteggio a ciascuna e sceglie la migliore, a caso tra quelle a pari merito. Focus e obiettivi sono preferenze, non obblighi.

- **Fili**: elementi che lavorano sul filo, e tutti e quattro i fili toccati.
- **Avanti / indietro**: quanti elementi cambiano direzione.
- **Fluidità**: passi e turni che scorrono (Progressivo, Crossover, Cross Roll, Swing Roll…).
- **Varietà**: quante famiglie diverse compaiono.
- **Step sequence**: turni difficili diversi, piedi e sensi di rotazione equilibrati, varietà. Non è conforme ISU.

Ripetere due volte di fila la stessa famiglia è possibile, solo meno probabile.
