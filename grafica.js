// Dettagli grafici: tracce in piccolo e simboli delle famiglie.
import * as M from './motore/index.js';

/** Vero se nelle impostazioni la grafica è "semplice": niente solco, sfondo e animazioni automatiche. */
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

/** La traccia intera di uno o più passi, piccola e coricata: si va verso destra. */
export function coricata(passi, alto = 40, largo = 150) {
  const pezzi = M.traccia(passi).tratti.flatMap(({ piede, punti, direzione, giri }) => [0, ...giri].map((da, i, tutti) => ({
    piede, indietro: (direzione === 'B') !== (i % 2 === 1), punti: punti.slice(da, (tutti[i + 1] ?? punti.length - 1) + 1).map(([x, y]) => [y, x]) })));
  const p = pezzi.flatMap(z => z.punti), xs = p.map(a => a[0]), ys = p.map(a => a[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), L = Math.max(...xs) - x0, H = Math.max(...ys) - y0;
  const k = Math.min(alto / H, largo / L), P = ([x, y]) => `${((x - x0) * k + 5).toFixed(1)} ${((y - y0) * k + 5).toFixed(1)}`, [cx, cy] = P(p[0]).split(' '), colore = z => z.piede === 'L' ? 'sx' : 'dx';
  return `<svg class="coricata" width="${(L * k + 10).toFixed(1)}" height="${(H * k + 10).toFixed(1)}" aria-hidden="true">${pezzi.map(z => `<path class="${colore(z)}${z.indietro ? ' dietro' : ''}" d="M${z.punti.map(P).join('L')}"/>`).join('')}<circle class="${colore(pezzi[0])}" cx="${cx}" cy="${cy}" r="4.5"/></svg>`;
}
