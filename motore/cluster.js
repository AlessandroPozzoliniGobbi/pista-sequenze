// Cluster: tre turni difficili di fila sullo stesso piede, come chiede il manuale ISU 2026-27 per le sequenze di passi
// di singolo. Valgono rocker, counter, bracket, loop e twizzle da almeno 2 giri, tutti e tre diversi; il filo d'uscita di un turno
// è quello d'ingresso del successivo. In una sequenza i tre passi portano lo stesso numero in `cluster` e contano come un elemento.
import { CATALOGO, ELEMENTO } from './catalogo.js';

export const TURNI_CLUSTER = ['rocker', 'counter', 'bracket', 'loop', 'twizzle'];
/** Vero se l'elemento può stare in un cluster. */
export const daCluster = e => TURNI_CLUSTER.includes(e.famiglia) && (e.famiglia !== 'twizzle' || e.giri >= 2);

const buono = passi => passi.length === 3 && new Set(passi.map(p => ELEMENTO[p.id].famiglia)).size === 3
  && passi.every((p, i) => daCluster(ELEMENTO[p.id]) && (!i || ELEMENTO[passi[i - 1].id].uscita === ELEMENTO[p.id].ingresso));

/** Vero se ogni cluster della sequenza rispetta ancora la regola. */
export function clusterIntatti(passi) {
  const gruppi = {};
  for (const p of passi) if (p.cluster) (gruppi[p.cluster] ??= []).push(p);
  return Object.values(gruppi).every(buono);
}

/** Tre passi che partono dallo stato `da` e, se indicato, finiscono in `a`; null se non esistono. */
export function creaCluster({ da, a = null, escluse = [], numero = 1 }, caso = Math.random) {
  const turni = CATALOGO.filter(e => daCluster(e) && !escluse.includes(e.famiglia)), ordini = {};
  for (const x of turni) if (x.ingresso === da) for (const y of turni) if (y.ingresso === x.uscita && y.famiglia !== x.famiglia)
    for (const z of turni) if (z.ingresso === y.uscita && z.famiglia !== x.famiglia && z.famiglia !== y.famiglia && (!a || z.uscita === a))
      (ordini[[x.famiglia, y.famiglia, z.famiglia]] ??= []).push([x, y, z]);
  const tutti = Object.values(ordini);
  if (!tutti.length) return null;
  // Prima l'ordine dei turni, poi i giri del twizzle: pochi giri sono più probabili.
  const terne = tutti[Math.floor(caso() * tutti.length)], giri = t => t.reduce((n, e) => n + (e.giri ?? 0), 0);
  terne.sort((p, q) => giri(p) - giri(q));
  return terne[Math.floor(terne.length * caso() ** 2)].map(e => ({ id: e.id, cluster: numero }));
}

/** Mette un cluster al posto del passo i (o del cluster che lo contiene), senza toccare il resto. null se non è possibile. */
export function inserisciCluster(passi, i, escluse = [], caso = Math.random) {
  const p = passi[i];
  if (p.collegamento) return null;
  let inizio = i, fine = i;
  if (p.cluster) { while (passi[inizio - 1]?.cluster === p.cluster) inizio--; while (passi[fine + 1]?.cluster === p.cluster) fine++; }
  const numero = p.cluster ?? Math.max(0, ...passi.map(x => x.cluster ?? 0)) + 1;
  const nuovi = creaCluster({ da: ELEMENTO[passi[inizio].id].ingresso, a: ELEMENTO[passi[fine].id].uscita, escluse, numero }, caso);
  return nuovi && [...passi.slice(0, inizio), ...nuovi, ...passi.slice(fine + 1)];
}

/** Una sequenza fatta solo da un cluster. */
export function generaCluster(caso = Math.random) {
  const uno = lista => lista[Math.floor(caso() * lista.length)];
  return { passi: creaCluster({ da: uno(['L', 'R']) + uno(['-FO', '-FI', '-BO', '-BI']) }, caso), ripetibilita: 'nessuna' };
}

/** Il numero da mostrare per ogni passo: 1, 2, 3a, 3b, 3c, 4… e '+' per i collegamenti. Un cluster da solo è 1, 2, 3. */
export function numeri(passi) {
  const solo = passi.every(p => p.cluster && p.cluster === passi[0].cluster);
  let n = 0, lettera = 0;
  return passi.map((p, i) => {
    if (p.collegamento) return '+';
    if (!p.cluster || solo) return `${++n}`;
    if (passi[i - 1]?.cluster === p.cluster) lettera++; else { n++; lettera = 0; }
    return `${n}${'abc'[lettera]}`;
  });
}
/** Quanti elementi ha la sequenza: i collegamenti non contano, un cluster vale uno. */
export const quantiElementi = passi => new Set(numeri(passi).filter(x => x !== '+').map(x => parseInt(x))).size;
