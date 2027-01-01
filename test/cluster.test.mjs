import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../motore/index.js';

const famiglie = passi => passi.map(p => M.ELEMENTO[p.id].famiglia);

test('il cluster da solo: tre turni difficili diversi sullo stesso piede', () => {
  for (let i = 0; i < 300; i++) {
    const s = M.generaCluster(), e = s.passi.map(p => M.ELEMENTO[p.id]);
    assert.deepEqual(M.verifica(s), []);
    assert.equal(s.passi.length, 3);
    assert.equal(new Set(famiglie(s.passi)).size, 3);
    assert.ok(e.every(x => M.TURNI_CLUSTER.includes(x.famiglia) && (x.famiglia !== 'twizzle' || x.giri >= 2) && x.ingresso[0] === e[0].ingresso[0] && x.uscita[0] === e[0].ingresso[0]));
    assert.deepEqual(M.numeri(s.passi), ['1', '2', '3']);
    assert.ok(M.clusterIntatti(M.secondaPassata(s)));
  }
});

test('con un cluster la sequenza conta quanto chiesto e resta valida, anche dopo le modifiche', () => {
  for (const ripetibilita of ['nessuna', 'ciclo', 'opposto']) for (let i = 0; i < 25; i++) {
    const { ok, sequenza: s } = M.genera({ lunghezza: 6, cluster: true, ripetibilita, collegamenti: i % 2 === 0, partenza: i % 3 ? null : 'three' });
    assert.ok(ok);
    assert.deepEqual(M.verifica(s), []);
    assert.equal(s.passi.filter(p => p.cluster).length, 3);
    assert.equal(M.lunghezza(s), 6);
    assert.ok(M.clusterIntatti(s.passi));
    if (!(i % 3)) assert.equal(famiglie(s.passi)[0], 'three');
    for (const passi of [M.rigenera(s, new Set([0])), M.cambiaDifficolta(s, 1), M.cambiaDifficolta(s, -1)]) if (passi) {
      assert.deepEqual(M.verifica({ ...s, passi }), []);
      assert.ok(M.clusterIntatti(passi) && passi.filter(p => p.cluster).length === 3);
    }
    s.passi.forEach((_, k) => { for (const a of M.alternative(s, k)) assert.ok(M.clusterIntatti(a.sequenza.passi)); });
  }
});

test('numeri e inserimento al posto di un elemento', () => {
  const passi = [{ id: 'three-L-FO' }, { id: 'loop-L-BI' }, { id: 'three-L-BI' }], con = M.inserisciCluster(passi, 1);
  assert.deepEqual(M.numeri(con), ['1', '2a', '2b', '2c', '3']);
  assert.equal(M.quantiElementi(con), 3);
  assert.deepEqual(M.verifica({ passi: con, ripetibilita: 'nessuna' }), []);
  assert.equal(M.inserisciCluster(con, 2).length, 5); // su un cluster: lo cambia
  assert.equal(M.inserisciCluster([{ id: 'chasse-L-FO' }], 0), null); // un cluster non cambia piede
  assert.ok(!M.clusterIntatti([{ id: 'rocker-L-FO', cluster: 1 }, { id: 'twizzle-1-L-BO', cluster: 1 }, { id: 'loop-L-BO', cluster: 1 }]));
});

test('senza abbastanza turni difficili il cluster non si può fare', () => {
  assert.equal(M.genera({ cluster: true, escluse: ['rocker', 'counter', 'loop'] }).errore, 'cluster');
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

test('il twizzle è una linea continua: il tratteggio c’è solo prima e dopo, se si va indietro', () => {
  const inversioni = id => M.traccia([{ id }]).tratti[0].giri.length;
  assert.deepEqual(['twizzle-4-L-FO', 'twizzle-2.5-L-FO', 'twizzle-2.5-L-BO', 'twizzle-2-L-BO'].map(inversioni), [0, 1, 1, 2]);
});
