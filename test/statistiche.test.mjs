import test from 'node:test';
import assert from 'node:assert/strict';
import { riassumi } from '../statistiche.js';
import { scheda } from '../schede.js';
import { FAMIGLIE } from '../motore/index.js';

test('le statistiche contano elementi, piede, filo e famiglie mai provate', () => {
  const diario = [{ quando: 10, esito: 'facile', passi: ['three-L-FO', 'three-L-BI'] }, { quando: 20, esito: 'giusta', passi: ['loop-R-BO', 'sconosciuto'] }];
  const t = riassumi(diario);
  assert.deepEqual([t.prove, t.elementi, t.piede, t.filo], [2, 3, { L: 2, R: 1 }, { FO: 1, FI: 0, BO: 1, BI: 1 }]);
  assert.deepEqual(t.famiglie, [['three', 2], ['loop', 1]]);
  assert.equal(t.mai.length, FAMIGLIE.length - 2);
  assert.equal(riassumi(diario, 15).prove, 1);
});

test('ogni famiglia ha la sua scheda con almeno una fonte', () => {
  for (const f of FAMIGLIE) { const s = scheda(f.id); assert.ok(s.come && s.errori.length && s.fonti.every(x => x?.[1].startsWith('https://'))); }
});
