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
test('la stessa sequenza rifatta oggi è già votata, ieri o con un altro ordine no', async () => {
  const { giaVotata } = await import('../statistiche.js');
  const ora = new Date(2027, 0, 2, 12).getTime(), p = (ore, passi) => ({ quando: ora - ore * 36e5, esito: 'giusta', passi });
  assert.equal(giaVotata([p(1, ['a', 'b'])], [['a', 'b']], ora).quando, ora - 36e5);
  assert.equal(giaVotata([p(24, ['a', 'b'])], [['a', 'b']], ora), null);
  assert.equal(giaVotata([p(1, ['b', 'a'])], [['a', 'b']], ora), null);
});

test('l’elemento del giorno: ruota, mai lo stesso di ieri, prima quelli provati meno di recente', async () => {
  const { delGiorno } = await import('../statistiche.js');
  const giorno = n => new Date(2027, 0, 1 + n), visti = [];
  for (let n = 0, ieri; n < 60; n++) { const f = delGiorno([], ieri, giorno(n)); assert.notEqual(f, ieri); visti.push(ieri = f); }
  assert.ok(new Set(visti).size >= FAMIGLIE.length - 2);
  const diario = [{ quando: 1, passi: ['loop-L-FO'] }, { quando: 50, passi: FAMIGLIE.filter(f => !['loop', 'twizzle', 'change', 'chasse'].includes(f.id)).map(f => `${f.id}${{ mohawk: '-open', choctaw: '-open' }[f.id] ?? ''}-L-FO`) }];
  for (let n = 0; n < 8; n++) assert.ok(['loop', 'twizzle', 'change', 'chasse'].includes(delGiorno(diario, null, giorno(n))));
});
