// Cluster: due combinazioni di tre turni difficili, una per piede, come chiede il manuale ISU 2026-27 per le sequenze
// di passi di singolo. In ognuna: stesso piede, niente tre, cambi di filo o salti, e il filo d'uscita di un turno è
// quello d'ingresso del successivo. Tra le due si può ripetere un solo tipo di turno. Il twizzle vale da 2 giri.
import { CATALOGO, ELEMENTO } from './catalogo.js';

export const TURNI_CLUSTER = ['rocker', 'counter', 'bracket', 'loop', 'twizzle'];
const adatto = e => TURNI_CLUSTER.includes(e.famiglia) && (e.famiglia !== 'twizzle' || e.giri >= 2);

/** Vero se i passi sono due cluster validi, uno per piede, separati solo da passi di collegamento. */
export function eCluster(passi) {
  const gruppi = [[]];
  for (const p of passi) {
    if (!p.collegamento) gruppi.at(-1).push(ELEMENTO[p.id]);
    else if (gruppi.at(-1).length) gruppi.push([]);
  }
  const tutti = gruppi.flat();
  return gruppi.length === 2 && gruppi.every(g => g.length === 3 && g.every(e => adatto(e) && e.ingresso[0] === g[0].ingresso[0]))
    && gruppi[0][0].ingresso[0] !== gruppi[1][0].ingresso[0]
    && tutti.length - new Set(tutti.map(e => e.famiglia)).size <= 1;
}

export function generaCluster(caso = Math.random) {
  const uno = lista => lista[Math.floor(caso() * lista.length)];
  const mescola = lista => { const l = [...lista]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(caso() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  for (;;) {
    const turni = mescola(TURNI_CLUSTER), primi = turni.slice(0, 3), secondi = mescola([...turni.slice(3), uno(primi)]);
    let stato = uno(['L', 'R']) + uno(['-FO', '-FI', '-BO', '-BI']);
    const serie = famiglie => famiglie.map(f => {
      const possibili = CATALOGO.filter(e => e.famiglia === f && e.ingresso === stato && adatto(e));
      // Meno giri, più probabile: un twizzle da 4 e mezzo deve restare raro.
      const e = f === 'twizzle' ? possibili[Math.floor(possibili.length * caso() ** 2)] : uno(possibili);
      stato = e.uscita;
      return { id: e.id };
    });
    const prima = serie(primi);
    const ponti = CATALOGO.filter(e => e.ingresso === stato && e.uscita[0] !== stato[0] && ['chasse', 'crossroll', 'crossover'].includes(e.famiglia));
    if (!ponti.length) continue; // questi passi partono solo da un filo esterno
    const ponte = uno(ponti);
    stato = ponte.uscita;
    return { passi: [...prima, { id: ponte.id, collegamento: true }, ...serie(secondi)], ripetibilita: 'nessuna' };
  }
}
