import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../motore/index.js';

const ids = (...a) => a.map(id => ({ id }));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const quasi = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test('doppio tre: una sola semicirconferenza, cuspidi a 1/3 e 2/3 verso l’interno', () => {
  const t = M.traccia(ids('three-L-FI', 'three-L-BO'));
  assert.equal(t.curve.length, 1);
  assert.equal(t.tratti.length, 1);
  const { raggio: r, lunghezza } = t.curve[0], centro = [0, r];
  quasi(lunghezza, Math.PI * r);
  t.elementi.forEach((e, i) => {
    const a = Math.PI * (i + 1) / 3;
    quasi(e.punto[0], -r * Math.sin(a)); quasi(e.punto[1], r - r * Math.cos(a));
  });
  const minimo = Math.min(...t.tratti[0].punti.map(p => dist(p, centro)));
  quasi(minimo, r - 21);
});

test('la distanza tra gli elementi non cambia con il loro numero', () => {
  const t = n => M.traccia(ids(...['three-L-FI', 'three-L-BO', 'three-L-FI', 'three-L-BO'].slice(0, n))).curve[0].lunghezza / (n + 1);
  for (const n of [1, 2, 3, 4]) quasi(t(n), 130);
});

test('lato della cuspide: interno per tre e venda, esterno per controtre e controvenda', () => {
  for (const [f, verso] of [['three', 1], ['rocker', 1], ['bracket', -1], ['counter', -1]]) {
    const { tratti, elementi, curve } = M.traccia(ids(f + '-L-FO')), c = elementi[0].punto;
    // L-FO curva a sinistra: il centro della prima curva sta in (0, raggio).
    const punta = tratti[0].punti.reduce((a, b) => Math.abs(dist(b, c) - (verso > 0 ? 21 : 18)) < Math.abs(dist(a, c) - (verso > 0 ? 21 : 18)) ? b : a);
    assert.equal(Math.sign(curve[0].raggio - dist(punta, [0, curve[0].raggio])), verso, f);
  }
});

test('ogni variante e ogni sequenza generata ha una traccia continua', () => {
  const prova = passi => {
    const t = M.traccia(passi), e = passi.map(p => M.ELEMENTO[p.id]);
    assert.equal(t.elementi.length, passi.length);
    assert.equal(t.fili.length, passi.length + 1);
    assert.equal(t.tratti.length, 1 + e.filter(x => x.ingresso[0] !== x.uscita[0]).length);
    assert.equal(t.curve.length, 1 + e.filter(x => M.curva(x.ingresso) !== M.curva(x.uscita)).length);
    for (const { punti } of t.tratti) punti.forEach((p, i) => {
      assert.ok(p.every(Number.isFinite));
      if (i) assert.ok(dist(p, punti[i - 1]) < 9, `salto di ${dist(p, punti[i - 1])} in ${passi.map(x => x.id)}`);
    });
  };
  for (const e of M.CATALOGO) prova(ids(e.id));
  const varianti = { mohawk: ['open', 'closed', 'swing'], choctaw: ['open', 'closed'] };
  for (let i = 0; i < 200; i++) prova(M.genera({ lunghezza: 2 + i % 23, collegamenti: i % 2 > 0, varianti }).sequenza.passi);
});

test('destra e sinistra sono speculari', () => {
  const s = M.genera({ lunghezza: 12 }).sequenza, a = M.traccia(s.passi), b = M.traccia(M.secondaPassata(s));
  a.tratti.forEach((t, i) => t.punti.forEach((p, k) => { quasi(p[0], -b.tratti[i].punti[k][0]); quasi(p[1], b.tratti[i].punti[k][1]); }));
});
