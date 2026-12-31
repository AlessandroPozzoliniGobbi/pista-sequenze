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

/** Frasi brevi per la scheda dell'elemento. */
export function spiega(e) {
  const a = e.ingresso, b = e.uscita, frasi = [];
  frasi.push(a[0] === b[0] ? 'Il piede portante resta lo stesso.' : `Cambia piede: da ${a[0] === 'L' ? 'sinistro a destro' : 'destro a sinistro'}.`);
  const dir = a[2] !== b[2], filo = a[3] !== b[3];
  const p = PAROLE.it, d = s => `${p[s[2]]} ${p[s[3]]}`.toLowerCase();
  if (dir || filo) frasi.push(`${dir && filo ? 'Cambiano direzione e filo' : dir ? 'Cambia direzione, il filo resta lo stesso' : 'Cambia filo, la direzione resta la stessa'}: ${d(a)} → ${d(b)}.`);
  else frasi.push(`Direzione e filo restano gli stessi: ${d(a)}.`);
  if (e.senso) frasi.push(`Si gira in senso ${e.senso === 'CW' ? 'orario (CW)' : 'antiorario (CCW)'}, ${e.senso === curva(a) ? 'verso la' : 'opposto alla'} curva d’ingresso.`);
  frasi.push(NOTE[e.famiglia]);
  return frasi;
}
