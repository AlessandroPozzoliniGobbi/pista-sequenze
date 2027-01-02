// Conta che cosa si è allenato davvero: solo le sequenze a cui si è dato un voto. Nessuna interfaccia.
import { ELEMENTO, FAMIGLIA, FAMIGLIE } from './motore/index.js';

/** diario: [{ quando, esito, passi: [id] }]. da: istante da cui contare. */
export function riassumi(diario, da = 0) {
  const prove = diario.filter(p => p.quando >= da), elementi = prove.flatMap(p => p.passi).map(id => ELEMENTO[id]).filter(Boolean);
  const conta = (chiavi, f) => Object.fromEntries(chiavi.map(k => [k, elementi.filter(e => f(e) === k).length]));
  const famiglie = conta(Object.keys(FAMIGLIA), e => e.famiglia);
  return {
    prove: prove.length, elementi: elementi.length,
    piede: conta(['L', 'R'], e => e.ingresso[0]),
    filo: conta(['FO', 'FI', 'BO', 'BI'], e => e.ingresso.slice(2)),
    famiglie: Object.entries(famiglie).filter(([, n]) => n).sort((a, b) => b[1] - a[1]),
    mai: FAMIGLIE.map(f => f.id).filter(k => !famiglie[k]),
    esiti: Object.fromEntries(['facile', 'giusta', 'difficile'].map(k => [k, prove.filter(p => p.esito === k).length])),
  };
}

/** L'ultima prova di oggi con gli stessi elementi nello stesso ordine, se c'è. elenchi: le liste di id che valgono come uguali. */
export function giaVotata(diario, elenchi, ora = Date.now()) {
  const giorno = new Date(ora).toDateString(), cerca = new Set(elenchi.map(x => x.join()));
  return diario.findLast(p => new Date(p.quando).toDateString() === giorno && cerca.has(p.passi.join())) ?? null;
}

/** La famiglia da proporre oggi: a rotazione tra quelle provate meno di recente, mai la stessa di ieri. Senza prove, a rotazione tra tutte. */
export function delGiorno(diario, ieri, ora = new Date()) {
  const ultima = Object.fromEntries(FAMIGLIE.map(f => [f.id, 0]));
  for (const p of diario) for (const id of p.passi) { const f = ELEMENTO[id]?.famiglia; if (f in ultima) ultima[f] = Math.max(ultima[f], p.quando); }
  const ordine = Object.keys(ultima).filter(f => f !== ieri).sort((a, b) => ultima[a] - ultima[b]), limite = ultima[ordine[3]];
  const scelte = ordine.filter(f => ultima[f] <= limite); // almeno quattro
  return scelte[Math.floor(Date.UTC(ora.getFullYear(), ora.getMonth(), ora.getDate()) / 864e5) % scelte.length];
}
