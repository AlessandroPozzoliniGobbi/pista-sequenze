import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../motore/index.js';

test('i cluster generati rispettano la regola', () => {
  for (let i = 0; i < 300; i++) {
    const s = M.generaCluster(), e = s.passi.map(p => M.ELEMENTO[p.id]);
    assert.deepEqual(M.verifica(s), []);
    assert.ok(M.eCluster(s.passi));
    assert.ok(e.every(x => x.famiglia !== 'twizzle' || x.giri >= 2));
    assert.ok(M.eCluster(M.secondaPassata(s)));
  }
});

test('eCluster riconosce quello che non va', () => {
  const ids = (...a) => a.map(id => id.startsWith('+') ? { id: id.slice(1), collegamento: true } : { id });
  assert.ok(M.eCluster(ids('rocker-L-FO', 'loop-L-BO', 'counter-L-BO', '+crossroll-L-FO', 'bracket-R-FO', 'twizzle-2-R-BI', 'rocker-R-BI')));
  assert.ok(!M.eCluster(ids('rocker-L-FO', 'loop-L-BO', 'counter-L-BO', '+crossroll-L-FO', 'bracket-R-FO', 'twizzle-1-R-BI', 'rocker-R-BI')), 'twizzle da un giro');
  assert.ok(!M.eCluster(ids('rocker-L-FO', 'loop-L-BO', 'counter-L-BO', '+crossroll-L-FO', 'counter-R-FO', 'loop-R-BO', 'rocker-R-BO')), 'tre tipi ripetuti');
  assert.ok(!M.eCluster(ids('rocker-L-FO', 'loop-L-BO', 'counter-L-BO')), 'un solo piede');
});

test('il progressivo non si propone più, ma le sequenze salvate restano valide', () => {
  assert.ok(!M.CATALOGO.some(e => e.famiglia === 'progressive') && !M.FAMIGLIE.some(f => f.id === 'progressive'));
  const passi = [{ id: 'progressive-L-FO' }, { id: 'three-R-FI' }];
  assert.deepEqual(M.verifica({ passi, ripetibilita: 'nessuna' }), []);
  assert.ok(M.rigenera({ passi, ripetibilita: 'nessuna' }, new Set([0])));
});

test('twizzle da 1 a 4 giri e mezzo: con il mezzo giro cambiano direzione e filo', () => {
  const t = M.CATALOGO.filter(e => e.famiglia === 'twizzle' && e.ingresso === 'R-FO');
  assert.deepEqual(t.map(e => e.giri), [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5]);
  for (const e of t) assert.equal(e.uscita, e.giri % 1 ? 'R-BI' : 'R-FO');
});
