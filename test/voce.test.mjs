import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGO } from '../motore/index.js';
import { frase, scegli } from '../voce.js';

test('la frase usa le grafie approvate e dice fili e piede', () => {
  const di = f => frase(CATALOGO.find(f));
  assert.equal(di(e => e.id === 'bracket-L-FO'), 'Controtré. Piede sinistro, avanti esterno. Esci indietro interno.');
  for (const e of CATALOGO) {
    assert.match(frase(e), /^[^.]+\. Piede (sinistro|destro), (avanti|indietro) (esterno|interno)\.( Esci [^.]+\.)?$/);
    assert.doesNotMatch(frase(e), /Controtre|Choctaw|\d/);
  }
});

test('sceglie una voce italiana, e senza rete solo una installata', () => {
  const google = { name: 'Google italiano', lang: 'it-IT', localService: false }, locale = { name: 'italiano Italia', lang: 'it_IT', localService: true };
  const inglese = { name: 'Google US English', lang: 'en-US', localService: false };
  assert.equal(scegli([inglese, locale, google]), google);
  assert.equal(scegli([inglese, locale, google], false), locale);
  assert.equal(scegli([inglese, google], false), undefined);
  assert.equal(scegli([inglese]), undefined);
});
