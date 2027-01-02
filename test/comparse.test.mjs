import test from 'node:test';
import assert from 'node:assert/strict';
import { daiNumeri, dopoIlVoto, paginaVuota } from '../comparse.js';
import { PASSAGGI } from '../mascotte.js';
import { FAMIGLIE } from '../motore/index.js';

const prova = (...passi) => ({ quando: 1, esito: 'giusta', passi }), nomi = id => id;

test('il consiglio dai numeri: prima il piede che lavora meno, poi ciò che manca', () => {
  assert.equal(daiNumeri([prova('three-L-FO')], 0, nomi), null, 'con poche prove non dice niente');
  const sbilanciato = Array(3).fill(prova('three-L-FO', 'three-L-FO', 'three-R-FO'));
  assert.deepEqual(daiNumeri(sbilanciato, 0, nomi), { testo: 'Destro 3, sinistro 6. Pareggiamo?', tasto: 'Genera per il destro', a: 'generaPiede', v: 'R' });
  const pari = Array(3).fill(prova('three-L-FO', 'three-R-FO')), c = daiNumeri(pari, 0, nomi);
  assert.equal(c.a, 'scheda');
  assert.ok(FAMIGLIE.some(f => c.v === `${f.id}::L-FO`) && !c.v.startsWith('three'));
});

test('dopo il voto propone la mossa giusta, e festeggia ogni dieci prove', () => {
  assert.equal(dopoIlVoto('difficile', 3).v, '-1');
  assert.equal(dopoIlVoto('facile', 3).v, '1');
  assert.equal(dopoIlVoto('giusta', 3).a, 'genera');
  assert.match(dopoIlVoto('giusta', 20).testo, /^20 prove/);
});

test('nella pagina vuota di una cartella la sequenza nasce lì', () => {
  assert.equal(paginaVuota('storico', 'salvate', 'abc').v, 'abc');
  assert.equal(paginaVuota('storico', 'preferite', null).a, undefined);
  assert.equal(paginaVuota('statistiche', 'preferite', null).a, 'vai');
});

test('ogni passaggio comincia e finisce fuori scena, senza scatti né numeri rotti', () => {
  for (const [nome, { T, f, taglia }] of Object.entries(PASSAGGI)) {
    for (const t of [0, T]) { const { x, y = 0 } = f(t); assert.ok(x <= -60 || x >= 390 || (taglia && y >= 60), `${nome} a ${t}`); }
    let prima = f(0);
    for (let t = 1 / 60; t <= T; t += 1 / 60) {
      const q = f(t); for (const k in q) assert.ok(Number.isFinite(q[k]), `${nome}.${k}`);
      if (Math.abs(q.x - prima.x) < 400) assert.ok(Math.abs(q.x - prima.x) < 12 && Math.abs((q.rot ?? 0) - (prima.rot ?? 0)) < 14, `${nome} scatta a ${t.toFixed(2)}`);
      prima = q;
    }
  }
});
