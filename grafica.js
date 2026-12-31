// Dettagli grafici: copertina del generatore e simboli delle famiglie.
import * as M from './motore/index.js';

/** Vero se nelle impostazioni la grafica è "semplice": niente solco, copertina, sfondo e animazioni automatiche. */
export const semplice = () => document.documentElement.dataset.grafica === 'semplice';

const SIMBOLI = {
  three: 'M3 17C4 9 9 6 14 12C19 6 24 9 25 17',
  bracket: 'M3 17C6 13 12 13 14 4C16 13 22 13 25 17',
  rocker: 'M3 17C4 8 10 6 14 14C16 10 22 10 25 3',
  counter: 'M3 17C8 17 13 13 14 5C16 12 22 12 25 3',
  loop: 'M3 17C8 17 18 14 18 8C18 3 10 3 10 8C10 14 20 17 25 17',
  twizzle: 'M2 15Q7 15 8.500 5Q10 15 14 15Q18 15 19.500 5Q21 15 26 15',
  mohawk: 'M3 17C4 10 8 7 12.500 7M15.500 7C20 7 24 10 25 17',
  choctaw: 'M3 16C5 8 11 7 17 12M12 13C18 12 23 9 25 3',
  change: 'M3 15C4 5 14 4 14 10C14 16 24 15 25 5',
  chasse: 'M3 12C9 8 15 7 20 8M11 16C16 13 21 13 25 15',
  progressive: 'M3 16C6 10 11 8 16 9M12 5C18 4 23 7 25 13',
  crossover: 'M3 16C11 14 17 10 20 4M9 4C12 10 18 14 25 16',
  crossroll: 'M3 4C4 13 11 16 17 12M12 8C18 4 24 7 25 16',
  swingroll: 'M3 13C7 4 21 4 25 13M9 17Q14 13 19 17',
};
/** Piccolo simbolo della famiglia, senza colore proprio. */
export const simbolo = famiglia => `<svg class="simbolo" viewBox="0 0 28 20" aria-hidden="true"><path d="${SIMBOLI[famiglia]}"/></svg>`;

/** Copertina: una traccia vera, diversa a ogni apertura, coricata e in movimento verso destra. */
export function copertina(svg) {
  const s = M.genera({ ...M.OPZIONI_BASE, lunghezza: 10, varianti: { mohawk: ['open'], choctaw: ['open'] } });
  if (!s.ok) return;
  const { tratti } = M.traccia(s.sequenza.passi), punti = tratti.flatMap(t => t.punti);
  const xs = punti.map(p => p[0]), ys = punti.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), largo = Math.max(...ys) - y0;
  const alto = 150, larghezza = 390, k = Math.min((alto - 24) / (x1 - x0), 1); // riempie l'altezza, esce a destra
  const P = ([x, y]) => `${((y - y0) * k - (largo * k > larghezza ? 14 : (largo * k - larghezza) / 2)).toFixed(1)} ${(alto / 2 + (x - (x0 + x1) / 2) * k).toFixed(1)}`;
  let n = 0;
  svg.setAttribute('viewBox', `0 0 ${larghezza} ${alto}`);
  svg.innerHTML = tratti.map(({ piede, punti, direzione, giri }) => [0, ...giri].map((da, i, tutti) => {
    const indietro = (direzione === 'B') !== (i % 2 === 1);
    return `<path class="${piede === 'L' ? 'sx' : 'dx'} ${indietro ? 'dietro' : ''}" style="--n:${n++}" pathLength="100" d="M${punti.slice(da, (tutti[i + 1] ?? punti.length - 1) + 1).map(P).join('L')}"/>`;
  }).join('')).join('');
}
