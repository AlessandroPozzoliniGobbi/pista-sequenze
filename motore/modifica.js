// Modifiche a una sequenza già pronta: rigenerarne una parte, renderla più facile o più difficile, proseguirla a mano.
import { CATALOGO, ELEMENTO, FAMIGLIA, specchia } from './catalogo.js';
import { clusterIntatti, daCluster } from './cluster.js';
import { OPZIONI_BASE, LUNGHEZZA_MAX, punteggio, verifica } from './motore.js';

const punti = id => 'FMD'.indexOf(ELEMENTO[id].livello);
const fine = (seq, inizio) => seq.ripetibilita === 'ciclo' ? inizio : seq.ripetibilita === 'opposto' ? specchia(inizio) : null;
const doppioni = passi => passi.filter((p, i) => i && ELEMENTO[p.id].famiglia === ELEMENTO[passi[i - 1].id].famiglia).length;
const pesca = (lista, peso, caso) => {
  const pesi = lista.map(peso);
  let r = caso() * pesi.reduce((a, b) => a + b, 0);
  return lista.find((_, i) => (r -= pesi[i]) < 0) ?? lista.at(-1);
};

// Gli elementi ammessi in un posto. Quello che c'è già resta sempre possibile: così una soluzione esiste comunque.
function candidati(passo, o, livelli) {
  if (passo.cluster) return CATALOGO.filter(daCluster);
  return [ELEMENTO[passo.id], ...CATALOGO.filter(e => e.id !== passo.id && !o.escluse.includes(e.famiglia)
    && (!o.varianti[e.famiglia] || o.varianti[e.famiglia].includes(e.variante))
    && (passo.collegamento ? FAMIGLIA[e.famiglia].collegamento : !livelli.length || livelli.includes(e.livello)))];
}
const complete = opzioni => ({ ...OPZIONI_BASE, ...opzioni, varianti: { ...OPZIONI_BASE.varianti, ...opzioni.varianti } });

/**
 * Cambia tutti i passi tranne quelli bloccati (indici). Restituisce i nuovi passi, oppure null se non c'è
 * un'altra sequenza possibile tra quei passi. I cluster restano cluster.
 */
export function rigenera(seq, bloccati, opzioni = {}, caso = Math.random) {
  const o = complete(opzioni), n = seq.passi.length;
  const posti = seq.passi.map((p, i) => bloccati.has(i) ? [ELEMENTO[p.id]] : candidati(p, o, o.livelli));
  const memo = new Map();
  const arriva = (i, s, meta) => { // dal posto i, partendo dallo stato s, si può finire in meta?
    if (i === n) return !meta || s === meta;
    const k = `${i}|${s}|${meta}`;
    if (!memo.has(k)) memo.set(k, posti[i].some(e => e.ingresso === s && arriva(i + 1, e.uscita, meta)));
    return memo.get(k);
  };
  let migliore = null, massimo = -Infinity;
  for (let giro = 0; giro < 120; giro++) {
    const passi = [];
    let stato = null, meta = null, prima = null;
    for (let i = 0; i < n; i++) {
      const possibili = posti[i].filter(e => i ? e.ingresso === stato && arriva(i + 1, e.uscita, meta) : arriva(1, e.uscita, fine(seq, e.ingresso)));
      // Prima la famiglia, poi la variante: chi ha più varianti non prevale.
      const quante = {};
      for (const e of possibili) quante[e.famiglia] = (quante[e.famiglia] ?? 0) + 1;
      const e = pesca(possibili, e => (e.id === seq.passi[i].id ? .03 : 1) * (e.famiglia === prima ? .3 : 1) / quante[e.famiglia], caso);
      if (!i) meta = fine(seq, e.ingresso);
      stato = e.uscita; prima = e.famiglia;
      passi.push({ ...seq.passi[i], id: e.id });
    }
    const diversi = passi.filter((p, i) => p.id !== seq.passi[i].id).length;
    if (!diversi || !clusterIntatti(passi)) continue;
    const p = punteggio(passi, o) + diversi / n - .25 * doppioni(passi) + .2 * caso();
    if (p > massimo) { migliore = passi; massimo = p; }
  }
  return migliore;
}

/** Somma delle difficoltà: F vale 0, M vale 1, D vale 2. I collegamenti non contano. */
export const fatica = passi => passi.reduce((t, p) => t + (p.collegamento ? 0 : punti(p.id)), 0);

/**
 * Rende la sequenza più facile (verso = -1) o più difficile (verso = 1) cambiando meno passi possibile.
 * Inizio, lunghezza e ripetibilità restano uguali. Restituisce i nuovi passi, o null se è già al limite.
 */
export function cambiaDifficolta(seq, verso, opzioni = {}, caso = Math.random) {
  const o = complete(opzioni), n = seq.passi.length, inizio = ELEMENTO[seq.passi[0].id].ingresso, meta = fine(seq, inizio);
  const posti = seq.passi.map(p => candidati(p, o, []));
  const ora = fatica(seq.passi), salto = Math.max(1, Math.round(seq.passi.filter(p => !p.collegamento).length / 4));
  let migliore = null, meno = Infinity;
  for (let giro = 0; giro < (seq.passi.some(p => p.cluster) ? 40 : 5); giro++) {
    const gusto = posti.map(l => new Map(l.map(e => [e.id, 3 * caso()]))), memo = new Map();
    // Il modo migliore di completare dal posto i con una certa difficoltà ancora da spendere.
    const completa = (i, s, resto) => {
      if (resto < 0) return null;
      if (i === n) return resto === 0 && (!meta || s === meta) ? { valore: 0 } : null;
      const k = `${i}|${s}|${resto}`;
      if (memo.has(k)) return memo.get(k);
      let scelta = null;
      for (const e of posti[i]) {
        if (e.ingresso !== s) continue;
        const poi = completa(i + 1, e.uscita, resto - (seq.passi[i].collegamento ? 0 : punti(e.id)));
        const valore = poi && poi.valore + (e.id === seq.passi[i].id ? 10 : gusto[i].get(e.id));
        if (poi && (!scelta || valore > scelta.valore)) scelta = { valore, id: e.id, poi };
      }
      memo.set(k, scelta);
      return scelta;
    };
    for (let d = salto; d > 0; d--) {
      let x = completa(0, inizio, ora + verso * d);
      if (!x) continue;
      const passi = seq.passi.map(p => { const q = { ...p, id: x.id }; x = x.poi; return q; });
      if (!clusterIntatti(passi)) continue;
      if (doppioni(passi) - d < meno) { migliore = passi; meno = doppioni(passi) - d; }
      break;
    }
  }
  return migliore;
}

/** Elementi che possono venire dopo questi passi; senza passi, quelli che partono dallo stato indicato. */
export function seguenti(passi, stato) {
  if (passi.length >= LUNGHEZZA_MAX) return [];
  const s = passi.length ? ELEMENTO[passi.at(-1).id].uscita : stato;
  return CATALOGO.filter(e => e.ingresso === s);
}

/** Come si può ripetere una sequenza costruita a mano: 'ciclo', 'opposto' o null. */
export const ripetibile = passi => ['ciclo', 'opposto'].find(r => passi.length > 1 && !verifica({ passi, ripetibilita: r }).length) ?? null;
