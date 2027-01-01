import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../motore/index.js';

function caso(seme) { return () => { seme = seme * 1664525 + 1013904223 >>> 0; return seme / 2 ** 32; }; }
const esempi = (f) => {
  for (let k = 1; k <= 40; k++) {
    const r = caso(k), o = { lunghezza: 4 + k % 9, ripetibilita: ['nessuna', 'ciclo', 'opposto'][k % 3], collegamenti: k % 2 === 0 };
    f(M.genera(o, r).sequenza, o, r);
  }
};

test('rigenera cambia solo i passi non bloccati e resta valida', () => esempi((seq, o, r) => {
  const fermi = new Set(seq.passi.map((_, i) => i).filter(i => i % 3 === 0));
  const passi = M.rigenera(seq, fermi, o, r);
  if (!passi) return;
  assert.deepEqual(M.verifica({ ...seq, passi }), []);
  assert.equal(passi.length, seq.passi.length);
  for (const i of fermi) assert.equal(passi[i].id, seq.passi[i].id);
  assert.notDeepEqual(passi, seq.passi);
}));

test('rigenera rispetta esclusioni e difficoltà, e con tutto bloccato non propone niente', () => {
  const o = { lunghezza: 8, livelli: ['F'], escluse: ['three'] }, r = caso(5), seq = M.genera(o, r).sequenza;
  const passi = M.rigenera(seq, new Set([2]), o, r);
  for (const p of passi) { assert.equal(M.ELEMENTO[p.id].livello, 'F'); assert.notEqual(M.ELEMENTO[p.id].famiglia, 'three'); }
  assert.equal(M.rigenera(seq, new Set(seq.passi.keys()), o, r), null);
});

test('più facile e più difficile spostano la difficoltà nel verso giusto', () => esempi((seq, o, r) => {
  for (const verso of [-1, 1]) {
    const passi = M.cambiaDifficolta(seq, verso, o, r);
    if (!passi) continue;
    assert.deepEqual(M.verifica({ ...seq, passi }), []);
    assert.ok(Math.sign(M.fatica(passi) - M.fatica(seq.passi)) === verso);
    assert.equal(M.ELEMENTO[passi[0].id].ingresso, M.ELEMENTO[seq.passi[0].id].ingresso);
  }
}));

test('una sequenza tutta facile non può diventare più facile', () => {
  const seq = M.genera({ lunghezza: 8, livelli: ['F'] }, caso(3)).sequenza;
  assert.equal(M.cambiaDifficolta(seq, -1), null);
  assert.ok(M.cambiaDifficolta(seq, 1));
});

test('a mano si prosegue solo con elementi compatibili', () => {
  assert.ok(M.seguenti([], 'L-FO').every(e => e.ingresso === 'L-FO'));
  const passi = [{ id: 'three-L-FO' }];
  assert.ok(M.seguenti(passi).length && M.seguenti(passi).every(e => e.ingresso === 'L-BI'));
  assert.equal(M.ripetibile([...passi, { id: 'three-L-BI' }]), 'ciclo');
  assert.equal(M.ripetibile(passi), null);
  assert.deepEqual(M.seguenti(Array(M.LUNGHEZZA_MAX).fill({ id: 'loop-L-FO' })), []);
});
