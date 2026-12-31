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
// daConfermare: scelta non fissata dai documenti, da validare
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
  { id: 'twizzle', it: 'Twizzle', isu: 'Twizzle', uscita: s => s,
    varianti: [{ id: '1', it: '1 giro', isu: '1 rotation', giri: 1 }, { id: '2', it: '2 giri', isu: '2 rotations', giri: 2 }],
    livello: s => avanti(s) ? 'M' : 'D', rotazione: 1, fili: .5, fluidita: .4,
    daConfermare: 'Solo giri interi, 1 o 2, verso la curva d’ingresso e con uscita uguale all’ingresso.' },
  { id: 'mohawk', it: 'Mohawk', isu: 'Mohawk', uscita: s => altroPiede(altraDirezione(s)),
    varianti: [{ id: 'open', it: 'aperto', isu: 'open' }, { id: 'closed', it: 'chiuso', isu: 'closed' }, { id: 'swing', it: 'swing', isu: 'swing' }],
    livello: (s, v) => v !== 'open' ? 'D' : esterno(s) ? 'M' : 'F', rotazione: 1, fili: .3, fluidita: .7,
    daConfermare: 'Senso di rotazione: verso la curva d’ingresso.' },
  { id: 'choctaw', it: 'Choctaw', isu: 'Choctaw', uscita: s => altroPiede(altroFilo(altraDirezione(s))),
    varianti: [{ id: 'open', it: 'aperto', isu: 'open' }, { id: 'closed', it: 'chiuso', isu: 'closed' }],
    livello: (s, v) => v === 'open' && !(avanti(s) && esterno(s)) ? 'M' : 'D', rotazione: 1, fili: .7, fluidita: .5,
    daConfermare: 'Senso di rotazione: verso la curva d’ingresso.' },
  { id: 'change', it: 'Cambio di filo', isu: 'Change of Edge', uscita: altroFilo,
    livello: () => 'F', fili: 1, fluidita: .8 },
  { id: 'chasse', it: 'Chassé', isu: 'Chassé', uscita: s => altroPiede(altroFilo(s)), ingressi: esterno,
    livello: () => 'F', collegamento: true, fili: .1, fluidita: .8,
    daConfermare: 'Solo da esterno a interno dell’altro piede, sulla stessa curva.' },
  { id: 'progressive', it: 'Progressivo', isu: 'Progressive', uscita: s => altroPiede(altroFilo(s)), ingressi: tutti,
    livello: () => 'F', collegamento: true, fili: .1, fluidita: 1,
    daConfermare: 'Cambia piede e filo restando sulla stessa curva (esterno → interno e interno → esterno).' },
  { id: 'crossover', it: 'Crossover', isu: 'Crossover', uscita: s => altroPiede(altroFilo(s)), ingressi: esterno,
    livello: () => 'F', collegamento: true, fili: .1, fluidita: 1,
    daConfermare: 'Spinta su esterno e incrocio su interno dell’altro piede, sulla stessa curva.' },
  { id: 'crossroll', it: 'Cross Roll', isu: 'Cross Roll', uscita: altroPiede, ingressi: esterno,
    livello: () => 'F', collegamento: true, fili: .5, fluidita: 1,
    daConfermare: 'Solo da esterno a esterno dell’altro piede: la curva si inverte.' },
  { id: 'swingroll', it: 'Swing Roll', isu: 'Swing Roll', uscita: s => s,
    livello: () => 'M', collegamento: true, fili: .6, fluidita: 1,
    daConfermare: 'Piede e filo restano gli stessi.' },
];

export const FAMIGLIE = FAMIGLIE_DEF.map(({ id, it, isu, varianti, collegamento, fili, fluidita, daConfermare }) =>
  ({ id, it, isu, varianti: varianti ?? null, collegamento: !!collegamento, fili, fluidita, daConfermare: daConfermare ?? null }));
export const FAMIGLIA = Object.fromEntries(FAMIGLIE.map(f => [f.id, f]));

export const CATALOGO = FAMIGLIE_DEF.flatMap(f =>
  (f.varianti ?? [null]).flatMap(v => STATI.filter(f.ingressi ?? tutti).map(s => ({
    id: [f.id, v?.id, s].filter(Boolean).join('-'),
    famiglia: f.id,
    variante: v?.id ?? null,
    ingresso: s,
    uscita: f.uscita(s),
    livello: f.livello(s, v?.id),
    senso: f.rotazione ? verso(s, f.rotazione) : null,
    giri: v?.giri ?? null,
  }))));
export const ELEMENTO = Object.fromEntries(CATALOGO.map(e => [e.id, e]));

export const elementoSpeculare = e =>
  ELEMENTO[[e.famiglia, e.variante, specchia(e.ingresso)].filter(Boolean).join('-')];
