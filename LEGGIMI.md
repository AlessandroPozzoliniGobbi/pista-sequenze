# Pista / Sequenze

Generatore di sequenze di allenamento. Ogni sequenza si può vedere come elenco di passi o come traccia disegnata.

- `motore/`: catalogo, regole e ricerca. Non dipende dall'app: per usarlo altrove basta questa cartella (`import { genera } from './motore/index.js'`). `catalogo.json` serve a chi non usa JavaScript.
- `index.html`, `app.js`, `stile.css`: l'app per telefono.
- `animazione.js`: la traccia che si disegna da sola e il passo per passo. Le velocità sono `VELOCE` e `LENTA`, in cima al file.
- `voce.js`: legge gli elementi con la voce italiana del dispositivo. `DETTO` contiene le grafie che servono solo alla pronuncia. Il timbro cambia da un dispositivo all’altro e alcune voci, come “Google italiano” su Chrome per computer, richiedono la rete.
- `prova-voce.html`: pagina a parte per sentire e votare le pronunce.
- `tocco.js`: zoom e rotazione del disegno con due dita.
- `statistiche.js`: conta le prove fatte in pista. Una sequenza identica a una già votata oggi, anche se cancellata e rifatta, aggiorna quel voto invece di aggiungerne uno; il voto alla fine di “In pista” è sempre una prova nuova. Sceglie anche l'elemento del giorno (`delGiorno`), tra quelli provati meno di recente. `schede.js`: testi delle schede, con le fonti.
- `grafica.js`: copertina del generatore e simboli delle famiglie.
- `immagine.js`: dal disegno all’immagine PNG da condividere.
- `mascotte.js`: disegno e movimenti del fantasmino, calcolati fotogramma per fotogramma. `comparse.js`: quando compare, su quali bordi e che cosa dice; i tempi sono in cima al file. Esiste nella pagina solo mentre è in scena.
- `sw.js`, `manifest.webmanifest`, `icone/`: installazione e uso offline. `display: fullscreen` nasconde le barre di Android solo nell'app installata. Ora e batteria le mostra l'app (`telefono` in `app.js`); la batteria solo dove il browser la comunica.
- `catalogo-da-validare.md`: tutte le varianti in tabella, con le scelte da confermare.

## Provarla sul computer

Aprire `index.html` con un doppio clic non basta. Dalla cartella:

    python3 -m http.server 8000

e poi http://localhost:8000 nel browser.

## Modificarla

1. Livelli, uscite e pesi dei tag (`fili`, `fluidita`) stanno in `motore/catalogo.js`.
2. `node strumenti/esporta-catalogo.mjs` aggiorna le tabelle, `npm test` controlla il motore.
3. Aumentare `VERSIONE` in `sw.js`, altrimenti i telefoni tengono la versione vecchia.

## Come disegna

`motore/traccia.js` calcola un'unica traccia per tutta la sequenza, senza disegni già pronti:

1. comincia una curva nuova solo quando il verso si inverte;
2. mette gli elementi a distanza costante, quindi la curva si allarga se ne contiene di più;
3. modifica la curva intorno a ogni elemento (cuspide, anello, cambio di piede).

Nei cambi di piede come Chassé, Crossover e Cross Roll la seconda linea parte di fianco e rientra quando la prima è finita: è una scelta grafica, non un disegno ufficiale.

## Cluster

Tre turni difficili di fila sullo stesso piede, secondo il manuale ISU 2026-27 per il Technical Panel di singolo: valgono venda, controvenda, controtre, boccola e twizzle da almeno 2 giri, tutti e tre diversi; il filo d'uscita di un turno è quello d'ingresso del successivo. La regola è in `motore/cluster.js`.

Il pulsante **Cluster** ne crea uno da solo. Un cluster può anche stare dentro una sequenza (opzione nel generatore, “Costruisci a mano”, “Sostituisci”): conta come un elemento e i suoi turni sono numerati 3a, 3b, 3c.

## Difficoltà

Ogni elemento ha una difficoltà di partenza (F, M, D). Nelle Schede si può cambiare per una partenza, per tutte le partenze o per tutte le varianti: la scelta resta sul telefono, vale ovunque nell'app e si può annullare.

## Sequenze salvate

Una sequenza salvata o preferita non cambia mai: se la specchi o la modifichi, l'app lavora su una copia (“…, modificata”) che va tra le generate e si può salvare a parte. Le salvate si possono raggruppare in cartelle, anche una dentro l'altra; se si elimina una cartella, il contenuto passa in quella che la contiene. Da dentro una cartella, “Sequenza” porta al generatore e ciò che si crea si salva già lì: finché ci si lavora subito dopo averla creata cambia lei, poi vale la regola della copia.

## Come sceglie

Il motore calcola prima quali strade portano a una sequenza completa, quindi se una sequenza esiste la trova. Con un obiettivo o un focus ne crea 300, dà un punteggio a ciascuna e sceglie la migliore, a caso tra quelle a pari merito. Focus e obiettivi sono preferenze, non obblighi.

- **Fili**: elementi che lavorano sul filo, e tutti e quattro i fili toccati.
- **Avanti / indietro**: quanti elementi cambiano direzione.
- **Fluidità**: passi e turni che scorrono (Chassé, Crossover, Cross Roll, Swing Roll…).
- **Varietà**: quante famiglie diverse compaiono.
- **Step sequence**: turni difficili diversi, piedi e sensi di rotazione equilibrati, varietà. Non è conforme ISU.

Ripetere due volte di fila la stessa famiglia è possibile, solo meno probabile.
