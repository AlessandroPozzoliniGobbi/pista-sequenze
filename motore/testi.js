// Nomi e spiegazioni degli elementi, in italiano o con i termini ISU.
import { FAMIGLIA, curva } from './catalogo.js';

const PAROLE = {
  it: { L: 'Sinistro', R: 'Destro', F: 'Avanti', B: 'Indietro', O: 'Esterno', I: 'Interno' },
  isu: { L: 'Left', R: 'Right', F: 'Forward', B: 'Backward', O: 'Outside', I: 'Inside' },
};

export function nome(e, lingua = 'it') {
  const f = FAMIGLIA[e.famiglia], v = f.varianti?.find(x => x.id === e.variante);
  return f[lingua] + (v ? ' ' + v[lingua] : '');
}

export function stato(s, formato = 'compatto', lingua = 'it') {
  const p = PAROLE[lingua];
  return formato === 'compatto' ? s : [p[s[0]], p[s[2]], p[s[3]]].join(' · ');
}

const NOTE = {
  three: 'La traccia resta sullo stesso lobo.',
  bracket: 'La traccia resta sullo stesso lobo.',
  rocker: 'La traccia passa su un altro lobo.',
  counter: 'La traccia passa su un altro lobo.',
  loop: 'La traccia è un piccolo anello ovale: ingresso e uscita si incrociano.',
  twizzle: 'Rotazione continua che viaggia, senza fermarsi.',
  mohawk: 'Le curve d’ingresso e d’uscita sono continue e di uguale profondità.',
  choctaw: 'La curva d’uscita è opposta a quella d’ingresso, con uguale profondità.',
  change: 'Si passa da una curva all’altra senza girarsi.',
  chasse: 'Il piede libero si appoggia accanto al portante, né davanti né dietro.',
  progressive: 'Il piede libero supera il portante prima di appoggiarsi.',
  crossover: 'Spinta e incrocio: il piede libero supera del tutto il portante. Conta come un solo elemento.',
  crossroll: 'Il piede libero arriva di lato e si appoggia incrociato, quasi ad angolo retto.',
  swingroll: 'La gamba libera oscilla mentre il piede portante resta sul ghiaccio.',
};

/** I dati dell'elemento, da mostrare in una tabella: che cosa cambia tra ingresso e uscita, come si gira, che curva segue. */
export function dati(e) {
  const a = e.ingresso, b = e.uscita, p = PAROLE.it;
  return {
    righe: [['Piede', 0], ['Direzione', 2], ['Filo', 3]].map(([titolo, k]) => ({ titolo, entra: p[a[k]], esce: p[b[k]], cambia: a[k] !== b[k] })),
    rotazione: e.senso && { senso: e.senso, nome: e.senso === 'CW' ? 'Oraria' : 'Antioraria', verso: e.senso === curva(a) ? 'verso la curva' : 'contro la curva' },
    stessaCurva: curva(a) === curva(b),
    nota: NOTE[e.famiglia],
  };
}
