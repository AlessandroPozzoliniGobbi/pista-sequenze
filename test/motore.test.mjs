import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../motore/index.js';

const el = M.ELEMENTO, genera = o => { const r = M.genera(o); assert.ok(r.ok, r.errore); return r.sequenza; };
const elems = s => s.passi.map(p => el[p.id]);
const ripeti = (n, f) => { for (let i = 0; i < n; i++) f(i); };

test('transizioni del documento', () => {
  const attese = {
    three: { FO: 'BI', FI: 'BO', BO: 'FI', BI: 'FO' }, bracket: { FO: 'BI', FI: 'BO', BO: 'FI', BI: 'FO' },
    rocker: { FO: 'BO', FI: 'BI', BO: 'FO', BI: 'FI' }, counter: { FO: 'BO', FI: 'BI', BO: 'FO', BI: 'FI' },
    loop: { FO: 'FO', FI: 'FI', BO: 'BO', BI: 'BI' }, mohawk: { FO: 'BO', FI: 'BI', BO: 'FO', BI: 'FI' },
    choctaw: { FO: 'BI', FI: 'BO', BO: 'FI', BI: 'FO' }, change: { FO: 'FI', FI: 'FO', BO: 'BI', BI: 'BO' },
  };
  for (const e of M.CATALOGO.filter(e => attese[e.famiglia])) {
    assert.equal(e.uscita.slice(2), attese[e.famiglia][e.ingresso.slice(2)], e.id);
    assert.equal(e.uscita[0] !== e.ingresso[0], ['mohawk', 'choctaw'].includes(e.famiglia), e.id);
  }
});

test('la curva è coerente con i lobi descritti nel documento', () => {
  const stessa = ['three', 'bracket', 'mohawk', 'chasse', 'progressive', 'crossover', 'loop', 'twizzle', 'swingroll'];
  for (const e of M.CATALOGO)
    assert.equal(M.curva(e.ingresso) === M.curva(e.uscita), stessa.includes(e.famiglia), e.id);
  assert.equal(el['three-L-FO'].senso, 'CCW');
  assert.equal(el['bracket-L-FO'].senso, 'CW');
});

test('livelli personali con le eccezioni', () => {
  const l = id => el[id].livello;
  assert.deepEqual(['three-L-BO', 'bracket-L-FO', 'bracket-R-BI', 'counter-R-FO', 'counter-R-FI', 'twizzle-2-L-FI', 'twizzle-1-L-BI', 'twizzle-3.5-L-FO',
    'mohawk-open-L-FI', 'mohawk-open-L-BI', 'mohawk-open-L-FO', 'mohawk-closed-L-FI', 'choctaw-open-L-FO', 'choctaw-open-L-FI', 'swingroll-L-FO'].map(l),
    ['F', 'M', 'D', 'D', 'M', 'M', 'D', 'D', 'F', 'F', 'M', 'D', 'D', 'M', 'M']);
});

test('ogni elemento ha lo speculare con lo stesso livello', () => {
  for (const e of M.CATALOGO) {
    const s = M.elementoSpeculare(e);
    assert.equal(s.uscita, M.specchia(e.uscita)); assert.equal(s.livello, e.livello);
    if (e.senso) assert.notEqual(s.senso, e.senso);
  }
});

test('opzioni rispettate in tutte le combinazioni', () => {
  for (const lunghezza of [2, 3, 8, 24]) for (const ripetibilita of ['nessuna', 'ciclo', 'opposto'])
    for (const livelli of [[], ['F'], ['M'], ['F', 'M']]) for (const collegamenti of [false, true]) {
      const r = M.genera({ lunghezza, ripetibilita, livelli, collegamenti });
      assert.ok(r.ok, JSON.stringify({ lunghezza, ripetibilita, livelli, collegamenti }));
      assert.deepEqual(M.verifica(r.sequenza), []);
      assert.equal(M.lunghezza(r.sequenza), lunghezza);
      const e = elems(r.sequenza);
      r.sequenza.passi.forEach((p, i) => {
        if (!p.collegamento && livelli.length) assert.ok(livelli.includes(e[i].livello));
        if (e[i].famiglia === 'mohawk') assert.equal(e[i].variante, 'open');
      });
      if (!collegamenti) assert.equal(e.length, lunghezza);
      if (ripetibilita === 'ciclo') assert.equal(e.at(-1).uscita, e[0].ingresso);
      if (ripetibilita === 'opposto') {
        const due = M.secondaPassata(r.sequenza).map(p => el[p.id]);
        assert.equal(e.at(-1).uscita, due[0].ingresso);
        assert.equal(due.at(-1).uscita, e[0].ingresso);
      }
    }
});

test('partenza, esclusioni ed errori', () => {
  for (const f of M.FAMIGLIE) assert.equal(elems(genera({ partenza: f.id }))[0].famiglia, f.id);
  ripeti(30, () => assert.ok(!elems(genera({ escluse: ['three', 'loop'], collegamenti: true })).some(e => ['three', 'loop'].includes(e.famiglia))));
  assert.equal(M.genera({ partenza: 'loop', escluse: ['loop'] }).errore, 'partenza_esclusa');
  assert.equal(M.genera({ partenza: 'loop', livelli: ['F'] }).errore, 'partenza_livello');
  assert.equal(M.genera({ escluse: M.FAMIGLIE.map(f => f.id) }).errore, 'nessun_elemento');
  assert.equal(M.genera({ escluse: M.FAMIGLIE.map(f => f.id).filter(f => f !== 'loop'), ripetibilita: 'opposto' }).errore, 'impossibile');
  assert.equal(M.genera({ lunghezza: 0 }).errore, 'lunghezza');
});

test('i collegamenti vengono usati davvero', () => {
  let n = 0; ripeti(20, () => n += genera({ collegamenti: true }).passi.filter(p => p.collegamento).length);
  assert.ok(n > 0);
});

test('focus e tag spostano la scelta', () => {
  const valore = (o, m) => { let t = 0; ripeti(30, () => t += M.punteggio(genera(o).passi, { ...M.OPZIONI_BASE, ...m })); return t / 30; };
  for (const m of [{ focus: 'L' }, { focus: 'R' }, { tag: ['fili'] }, { tag: ['direzione'] }, { tag: ['fluidita'] }, { tag: ['varieta'] }, { stile: 'step' }])
    assert.ok(valore(m, m) > valore({}, m) + .1, JSON.stringify(m));
});

test('sostituzioni sempre valide, troncate solo se serve', () => {
  ripeti(40, k => {
    const s = genera({ collegamenti: k % 2 > 0, ripetibilita: ['nessuna', 'ciclo', 'opposto'][k % 3] });
    const prima = JSON.stringify(s);
    s.passi.forEach((p, i) => {
      const alt = M.alternative(s, i);
      assert.ok(alt.length || p.collegamento); // da un filo interno c'è un solo passo di collegamento
      for (const a of alt) {
        assert.deepEqual(M.verifica(a.sequenza), [], a.id);
        if (!a.tronca) assert.equal(a.sequenza.passi.length, s.passi.length);
      }
    });
    assert.equal(JSON.stringify(s), prima);
  });
});

test('ogni elemento ha nome e dati', () => {
  for (const e of M.CATALOGO) { assert.ok(M.nome(e) && M.nome(e, 'isu')); const d = M.dati(e); assert.ok(d.nota && d.righe.every(r => r.entra && r.esce)); assert.equal(!!d.rotazione, !!e.senso); }
});

test('catalogo.json è allineato', () => {
  const j = JSON.parse(readFileSync(new URL('../motore/catalogo.json', import.meta.url)));
  assert.deepEqual(j, JSON.parse(JSON.stringify({ famiglie: M.FAMIGLIE, elementi: M.CATALOGO })));
});

test('le difficoltà si possono cambiare e il generatore le usa', () => {
  try {
    M.impostaLivelli({ 'loop-L-FO': 'F', 'loop-R-FO': 'sbagliato' });
    assert.equal(M.ELEMENTO['loop-L-FO'].livello, 'F');
    assert.equal(M.ELEMENTO['loop-R-FO'].livello, 'D');
    const altre = M.FAMIGLIE.map(f => f.id).filter(f => f !== 'loop');
    const r = M.genera({ lunghezza: 3, livelli: ['F'], escluse: altre });
    assert.deepEqual(r.sequenza.passi.map(p => p.id), Array(3).fill('loop-L-FO'));
  } finally { M.impostaLivelli(); }
  assert.ok(M.CATALOGO.every(e => e.livello === M.livelloOriginale(e.id)));
});
