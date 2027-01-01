// Testi delle schede: come si riconosce un elemento e quali errori capitano più spesso, con la fonte.
const FONTI = {
  nz: ['Stroking Skills Manual, federazione neozelandese', 'https://www.nzifsa.org.nz/rules/Stroking%20Skills%20Manual%202016.pdf'],
  isu: ['ISU, manuale del Technical Panel per la danza', 'https://skateontario.org/wp-content/uploads/2018/03/Dance-ISUHandbook-for-Technical-Panels-2022-23_Final-Aug.24.pdf'],
  star: ['Guida alle danze STAR 1-5, Skate Canada', 'https://www.riverviewskatingclub.ca/sites/files/Star%201-5%20Dance%20Resource%20Guide.pdf'],
};
const SCHEDE = {
  three: { come: 'Un giro su un piede solo, verso l’interno della curva. Cambiano direzione e filo, ma resti sullo stesso lobo.', errori: ['Girare troppo presto, prima del punto più alto del lobo.', 'Uscire sul filo sbagliato.', 'Far rumore con le punte invece di usare il filo.', 'Perdere il controllo di busto e gamba libera.'], fonti: ['nz'] },
  bracket: { come: 'Come il tre per direzione e filo, ma ruoti al contrario, verso l’esterno della curva.', errori: ['Grattare il ghiaccio durante il giro.', 'Cambiare filo appena prima o subito dopo il giro.', 'Girare lontano dal centro del lobo.'], fonti: ['nz'] },
  rocker: { come: 'Ruoti verso l’interno della curva e tieni lo stesso filo. Per questo la traccia passa su un altro lobo.', errori: ['Cambiare filo e fare un tre al posto della venda.', 'Arrivare troppo lenti.', 'Non fermare la rotazione dopo il giro.'], fonti: ['nz'] },
  counter: { come: 'Ruoti verso l’esterno della curva e tieni lo stesso filo. La traccia passa su un altro lobo.', errori: ['Cambiare filo in modo evidente prima del giro.', 'Arrivare troppo lenti.', 'Girare in diagonale rispetto all’asse.'], fonti: ['nz'] },
  loop: { come: 'Un piccolo anello su un piede solo. Piede, direzione e filo non cambiano.', errori: ['Fare un anello rotondo invece che allungato.', 'Appoggiare l’altro piede.', 'Perdere il controllo all’uscita.'], fonti: ['nz'] },
  twizzle: { come: 'Uno o più giri su un piede solo, continui, mentre ti sposti sul ghiaccio.', errori: ['Fermarsi a girare sul posto, come in una trottola.', 'Fare una serie di tre frenati invece di una rotazione continua.', 'Muovere le braccia senza controllo.'], fonti: ['isu', 'nz'] },
  mohawk: { come: 'Passi da un piede all’altro cambiando direzione. Il filo resta lo stesso e la curva continua.', errori: ['Appoggiare il secondo piede troppo lontano dal primo.', 'Arrivare sul filo sbagliato.', 'Anticipare il cambio di filo.'], fonti: ['nz'] },
  choctaw: { come: 'Passi da un piede all’altro cambiando direzione e filo. La curva d’uscita è opposta a quella d’ingresso.', errori: ['Grattare o far slittare la lama.', 'Perdere scorrimento nel passaggio.', 'Perdere il controllo dopo il cambio di piede.'], fonti: ['nz'] },
  change: { come: 'Su un piede solo passi da un filo all’altro senza girarti. La traccia disegna una S.', errori: ['Fare un cambio poco marcato, quasi piatto.', 'Aiutarsi troppo con il busto.', 'Lasciare andare la gamba libera.'], fonti: ['nz'] },
  chasse: { come: 'Il piede libero si appoggia accanto al portante, senza superarlo, e la curva continua.', errori: ['Restare su due piedi invece di spostare il peso.', 'Usare fili poco profondi.'], fonti: ['star', 'nz'] },
  progressive: { come: 'Il piede libero supera il portante prima di toccare il ghiaccio, e la curva continua.', errori: ['Incrociare i piedi: nel progressivo non c’è incrocio.', 'Spingere con la punta.'], fonti: ['star', 'nz'] },
  crossover: { come: 'Una spinta e un incrocio sulla stessa curva. Serve a prendere velocità.', errori: ['Spingere con la punta.', 'Non finire la seconda spinta.', 'Andare su e giù con il corpo.'], fonti: ['nz'] },
  crossroll: { come: 'Il piede libero passa davanti al portante, o dietro se vai all’indietro, e comincia una curva opposta.', errori: ['Spingere con la punta.', 'Usare fili poco profondi.', 'Piegare poco le ginocchia.'], fonti: ['nz'] },
  swingroll: { come: 'Un filo tenuto a lungo, mentre la gamba libera oscilla e torna accanto al portante.', errori: ['Fare una curva poco decisa.', 'Non distendere la gamba libera.'], fonti: ['star'], nota: 'Qui la fonte dice come va eseguito, non elenca errori: chiedi conferma al tuo allenatore.' },
};
export const scheda = id => ({ ...SCHEDE[id], fonti: SCHEDE[id].fonti.map(f => FONTI[f]) });
