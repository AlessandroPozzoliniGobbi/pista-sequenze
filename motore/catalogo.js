// Catalogo delle varianti concrete. Fonte: "Elementi e transizioni - corretto.md"
// e "classificazione_livelli_elementi.md". Nessuna dipendenza dall'app.
//
// Uno stato è "piede-direzione+filo": L-FO = sinistro, avanti, esterno.

const PIEDI = ['L', 'R'];
export const STATI = PIEDI.flatMap(p => ['FO', 'FI', 'BO', 'BI'].map(c => `${p}-${c}`));

const altroPiede = s => (s[0] === 'L' ? 'R' : 'L') + s.slice(1);
const altraDirezione = s => s.slice(0, 2) + (s[2] === 'F' ? 'B' : 'F') + s[3];
const altroFilo = s => s.slice(0, 3) + (s[3] === 'O' ? 'I' : 'O');
export const specchia = altroPiede;

// Verso in cui curva la traccia: CCW = antiorario, CW = orario.
export function curva(s) {
  const pari = (s[0] === 'L') === (s[2] === 'F');
  return pari === (s[3] === 'O') ? 'CCW' : 'CW';
}
const verso = (stato, segno) => segno > 0 ? curva(stato) : (curva(stato) === 'CW' ? 'CCW' : 'CW');

const avanti = s => s[2] === 'F';
const esterno = s => s[3] === 'O';
const tutti = () => true;

// uscita:   trasformazione dello stato d'ingresso
// ingressi: quali stati d'ingresso ammettono l'elemento
// rotazione: +1 verso la curva d'ingresso, -1 opposta, assente = nessuna rotazione
// fili / fluidita: pesi 0..1 usati dai tag di allenamento
// ritirata: non si propone più, ma le sequenze già salvate che la usano restano valide
const GIRI = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5];
const mezzo = giri => giri % 1 !== 0;
const FAMIGLIE_DEF = [
  { id: 'three', it: 'Tre', isu: 'Three-turn', uscita: s => altroFilo(altraDirezione(s)),
    livello: () => 'F', rotazione: 1, fili: .5, fluidita: .6 },
  { id: 'bracket', it: 'Controtre', isu: 'Bracket', uscita: s => altroFilo(altraDirezione(s)),
    livello: s => avanti(s) ? 'M' : 'D', rotazione: -1, fili: .8, fluidita: .2 },
  { id: 'rocker', it: 'Venda', isu: 'Rocker', uscita: altraDirezione,
    livello: () => 'M', rotazione: 1, fili: 1, fluidita: .4 },
  { id: 'counter', it: 'Controvenda', isu: 'Counter', uscita: altraDirezione,
    livello: s => avanti(s) && esterno(s) ? 'D' : 'M', rotazione: -1, fili: 1, fluidita: .4 },
  { id: 'loop', it: 'Boccola', isu: 'Loop', uscita: s => s,
    livello: () => 'D', rotazione: 1, fili: 1, fluidita: .3 },
  { id: 'twizzle', it: 'Twizzle', isu: 'Twizzle', uscita: (s, v) => mezzo(+v) ? altroFilo(altraDirezione(s)) : s, // con mezzo giro in più si esce come da un tre
    varianti: GIRI.map(g => ({ id: `${g}`, it: `${Math.floor(g)} gir${g < 2 ? 'o' : 'i'}${mezzo(g) ? ' e mezzo' : ''}`, isu: `${g} rotation${g === 1 ? '' : 's'}`, giri: g })),
    livello: (s, v) => avanti(s) && +v < 3 ? 'M' : 'D', rotazione: 1, fili: .5, fluidita: .4 },
  { id: 'mohawk', it: 'Mohawk', isu: 'Mohawk', uscita: s => altroPiede(altraDirezione(s)),
    varianti: [{ id: 'open', it: 'aperto', isu: 'open' }, { id: 'closed', it: 'chiuso', isu: 'closed' }, { id: 'swing', it: 'swing', isu: 'swing' }],
    livello: (s, v) => v !== 'open' ? 'D' : esterno(s) ? 'M' : 'F', rotazione: 1, fili: .3, fluidita: .7 },
  { id: 'choctaw', it: 'Choctaw', isu: 'Choctaw', uscita: s => altroPiede(altroFilo(altraDirezione(s))),
    varianti: [{ id: 'open', it: 'aperto', isu: 'open' }, { id: 'closed', it: 'chiuso', isu: 'closed' }],
    livello: (s, v) => v === 'open' && !(avanti(s) && esterno(s)) ? 'M' : 'D', rotazione: 1, fili: .7, fluidita: .5 },
  { id: 'change', it: 'Cambio di filo', isu: 'Change of Edge', uscita: altroFilo,
    livello: () => 'F', fili: 1, fluidita: .8 },
  { id: 'chasse', it: 'Chassé', isu: 'Chassé', uscita: s => altroPiede(altroFilo(s)), ingressi: esterno,
    livello: () => 'F', collegamento: true, fili: .1, fluidita: .8 },
  { id: 'progressive', it: 'Progressivo', isu: 'Progressive', ritirata: true, uscita: s => altroPiede(altroFilo(s)), ingressi: tutti,
    livello: () => 'F', collegamento: true, fili: .1, fluidita: 1 },
  { id: 'crossover', it: 'Crossover', isu: 'Crossover', uscita: s => altroPiede(altroFilo(s)), ingressi: esterno,
    livello: () => 'F', collegamento: true, fili: .1, fluidita: 1 },
  { id: 'crossroll', it: 'Cross Roll', isu: 'Cross Roll', uscita: altroPiede, ingressi: esterno,
    livello: () => 'F', collegamento: true, fili: .5, fluidita: 1 },
  { id: 'swingroll', it: 'Swing Roll', isu: 'Swing Roll', uscita: s => s,
    livello: () => 'M', collegamento: true, fili: .6, fluidita: 1 },
];

const TUTTE = FAMIGLIE_DEF.map(({ id, it, isu, varianti, collegamento, fili, fluidita, ritirata }) =>
  ({ id, it, isu, varianti: varianti ?? null, collegamento: !!collegamento, fili, fluidita, ritirata: !!ritirata }));
export const FAMIGLIE = TUTTE.filter(f => !f.ritirata);
export const FAMIGLIA = Object.fromEntries(TUTTE.map(f => [f.id, f]));

const ELEMENTI = FAMIGLIE_DEF.flatMap(f =>
  (f.varianti ?? [null]).flatMap(v => STATI.filter(f.ingressi ?? tutti).map(s => ({
    id: [f.id, v?.id, s].filter(Boolean).join('-'),
    famiglia: f.id,
    variante: v?.id ?? null,
    ingresso: s,
    uscita: f.uscita(s, v?.id),
    livello: f.livello(s, v?.id),
    senso: f.rotazione ? verso(s, f.rotazione) : null,
    giri: v?.giri ?? null,
  }))));
export const CATALOGO = ELEMENTI.filter(e => !FAMIGLIA[e.famiglia].ritirata);
export const ELEMENTO = Object.fromEntries(ELEMENTI.map(e => [e.id, e])); // anche le ritirate

const ORIGINALE = Object.fromEntries(ELEMENTI.map(e => [e.id, e.livello]));
export const livelloOriginale = id => ORIGINALE[id];
/** Difficoltà scelte da chi usa l'app, { id: 'F' | 'M' | 'D' }. Tutti gli altri elementi tornano a quella originale. */
export function impostaLivelli(scelti = {}) {
  for (const e of ELEMENTI) e.livello = ['F', 'M', 'D'].includes(scelti[e.id]) ? scelti[e.id] : ORIGINALE[e.id];
}

export const elementoSpeculare = e =>
  ELEMENTO[[e.famiglia, e.variante, specchia(e.ingresso)].filter(Boolean).join('-')];
