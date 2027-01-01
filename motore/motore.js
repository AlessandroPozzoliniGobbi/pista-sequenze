// Motore: genera, verifica e modifica sequenze. Modulo puro, senza interfaccia.
import { CATALOGO, ELEMENTO, FAMIGLIA, FAMIGLIE, STATI, specchia, elementoSpeculare } from './catalogo.js';
import { clusterIntatti, inserisciCluster, quantiElementi } from './cluster.js';

export const LUNGHEZZA_MIN = 2;
export const LUNGHEZZA_MAX = 24;
const MAX_COLLEGAMENTI = 2;
const TENTATIVI = 300;

export const OPZIONI_BASE = {
  lunghezza: 8,
  partenza: null,            // id famiglia, oppure null
  focus: null,               // 'L' | 'R' | null: preferenza, non obbligo
  tag: [],                   // 'fili' | 'direzione' | 'fluidita' | 'varieta'
  livelli: [],               // vuoto = tutti; altrimenti sottoinsieme di F, M, D
  ripetibilita: 'nessuna',   // 'nessuna' | 'ciclo' | 'opposto'
  escluse: [],               // id famiglie
  varianti: { mohawk: ['open'], choctaw: ['open'], twizzle: ['1', '1.5', '2'] },
  cluster: false,            // un elemento diventa un cluster: tre turni difficili, contati come uno
  collegamenti: false,       // consente al massimo 2 passi tra due elementi
  stile: 'libera',           // 'libera' | 'step' (step sequence libera, non ISU)
};

const elementi = passi => passi.map(p => ELEMENTO[p.id]);
const principali = passi => passi.filter(p => !p.collegamento).map(p => ELEMENTO[p.id]);
const media = (a, f) => a.reduce((t, x) => t + f(x), 0) / a.length;
const distinti = (a, f) => new Set(a.map(f)).size;
const cambiaDirezione = e => e.ingresso[2] !== e.uscita[2];

function raggruppa(lista, chiave) {
  const m = {};
  for (const e of lista) (m[chiave(e)] ??= []).push(e);
  return m;
}

function pesca(lista, peso, caso) {
  const pesi = lista.map(peso);
  let r = caso() * pesi.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lista.length; i++) if ((r -= pesi[i]) < 0) return lista[i];
  return lista[lista.length - 1];
}

// ---- Punteggio -------------------------------------------------------------

const TURNI_DIFFICILI = ['bracket', 'rocker', 'counter', 'loop', 'twizzle', 'choctaw'];
const equilibrio = (a, b) => a + b ? 2 * Math.min(a, b) / (a + b) : 0;
const varieta = seq => distinti(seq, e => e.famiglia) / Math.min(seq.length, FAMIGLIE.length);

const PUNTEGGI = {
  fili: seq => .7 * media(seq, e => FAMIGLIA[e.famiglia].fili)
    + .3 * distinti(seq.flatMap(e => [e.ingresso, e.uscita]), s => s.slice(2)) / 4,
  direzione: seq => media(seq, e => +cambiaDirezione(e)),
  fluidita: seq => media(seq, e => FAMIGLIA[e.famiglia].fluidita),
  varieta,
};
const conta = (seq, f) => seq.filter(f).length;
const punteggioStep = seq => (
  distinti(seq.filter(e => TURNI_DIFFICILI.includes(e.famiglia)), e => e.famiglia) / Math.min(seq.length, TURNI_DIFFICILI.length)
  + equilibrio(conta(seq, e => e.ingresso[0] === 'L'), conta(seq, e => e.ingresso[0] === 'R'))
  + equilibrio(conta(seq, e => e.senso === 'CW'), conta(seq, e => e.senso === 'CCW'))
  + varieta(seq)) / 4;

export function punteggio(passi, o) {
  const seq = principali(passi);
  let p = 0;
  for (const t of o.tag) p += PUNTEGGI[t](seq);
  if (o.focus) p += media(seq, e => +(e.ingresso[0] === o.focus));
  if (o.stile === 'step') p += punteggioStep(seq);
  return p;
}

// Quanto un singolo elemento favorisce gli obiettivi: orienta i tentativi.
function preferenza(e, o) {
  const f = FAMIGLIA[e.famiglia];
  let p = 1;
  if (o.tag.includes('fili')) p *= .15 + f.fili ** 2;
  if (o.tag.includes('fluidita')) p *= .15 + f.fluidita ** 2;
  if (o.tag.includes('direzione')) p *= cambiaDirezione(e) ? 1 : .2;
  if (o.focus) p *= (e.ingresso[0] === o.focus ? 1 : .2) * (e.uscita[0] === o.focus ? 1 : .2);
  if (o.stile === 'step') p *= TURNI_DIFFICILI.includes(e.famiglia) ? 1 : .5;
  return p;
}

// ---- Generazione -----------------------------------------------------------

function ammessi(o) {
  return CATALOGO.filter(e => !o.escluse.includes(e.famiglia)
    && (!o.varianti[e.famiglia] || o.varianti[e.famiglia].includes(e.variante)));
}

/**
 * Restituisce { ok: true, sequenza } oppure { ok: false, errore }.
 * errore: 'lunghezza' | 'partenza_esclusa' | 'partenza_livello' | 'nessun_elemento' | 'impossibile' | 'cluster'
 */
export function genera(opzioni = {}, caso = Math.random) {
  const o = { ...OPZIONI_BASE, ...opzioni, varianti: { ...OPZIONI_BASE.varianti, ...opzioni.varianti } };
  const n = o.lunghezza;
  if (!Number.isInteger(n) || n < LUNGHEZZA_MIN || n > LUNGHEZZA_MAX) return { ok: false, errore: 'lunghezza' };

  const disponibili = ammessi(o);
  const scelti = disponibili.filter(e => !o.livelli.length || o.livelli.includes(e.livello));
  if (o.partenza) {
    if (!disponibili.some(e => e.famiglia === o.partenza)) return { ok: false, errore: 'partenza_esclusa' };
    if (!scelti.some(e => e.famiglia === o.partenza)) return { ok: false, errore: 'partenza_livello' };
  }
  if (!scelti.length) return { ok: false, errore: 'nessun_elemento' };

  // I collegamenti non superano il livello massimo scelto.
  const massimo = o.livelli.length ? Math.max(...o.livelli.map(l => 'FMD'.indexOf(l))) : 2;
  const passaggi = o.collegamenti
    ? disponibili.filter(e => FAMIGLIA[e.famiglia].collegamento && 'FMD'.indexOf(e.livello) <= massimo) : [];
  const perIngresso = raggruppa(scelti, e => e.ingresso);
  const passaggiDa = raggruppa(passaggi, e => e.ingresso);

  // Raggiungibilità esatta: i tentativi non finiscono mai in un vicolo cieco e,
  // se una sequenza esiste, viene trovata.
  const memo = new Map();
  const ricorda = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
  const completa = (e, r, meta) => r === 1 ? !meta || e.uscita === meta : puoCollegare(r - 1, e.uscita, MAX_COLLEGAMENTI, meta);
  const puo = (r, s, meta) => ricorda(`${r}|${s}|${meta}`, () => (perIngresso[s] ?? []).some(e => completa(e, r, meta)));
  const puoCollegare = (r, s, j, meta) => ricorda(`${r}|${s}|${meta}|${j}`, () =>
    puo(r, s, meta) || (j > 0 && (passaggiDa[s] ?? []).some(c => puoCollegare(r, c.uscita, j - 1, meta))));

  const metaDi = s => o.ripetibilita === 'ciclo' ? s : o.ripetibilita === 'opposto' ? specchia(s) : null;
  const inizi = STATI.flatMap(s => (perIngresso[s] ?? [])
    .filter(e => (!o.partenza || e.famiglia === o.partenza) && completa(e, n, metaDi(s))));
  if (!inizi.length) return { ok: false, errore: 'impossibile' };

  // Prima la famiglia, poi la variante: le famiglie con più varianti non prevalgono.
  // La stessa famiglia due volte di fila è solo meno probabile, non vietata.
  const scegli = (lista, prima) => {
    const gruppi = Object.values(raggruppa(lista, e => e.famiglia));
    const peso = g => media(g, e => preferenza(e, o)) * (g[0].famiglia === prima?.famiglia ? .3 : 1);
    return pesca(pesca(gruppi, peso, caso), e => preferenza(e, o), caso);
  };

  function tentativo() {
    let e = scegli(inizi);
    const meta = metaDi(e.ingresso);
    const passi = [{ id: e.id }];
    for (let r = n - 1; r > 0; r--) {
      let s = e.uscita;
      for (let j = MAX_COLLEGAMENTI; j > 0; j--) {
        const vie = (passaggiDa[s] ?? []).filter(c => puoCollegare(r, c.uscita, j - 1, meta));
        if (!vie.length || (puo(r, s, meta) && caso() < .6)) break;
        const c = scegli(vie, e);
        passi.push({ id: c.id, collegamento: true });
        s = c.uscita;
      }
      e = scegli(perIngresso[s].filter(x => completa(x, r, meta)), e);
      passi.push({ id: e.id });
    }
    return passi;
  }

  let migliori = [], massimoPunti = -1;
  const tentativi = o.tag.length || o.focus || o.stile === 'step' ? TENTATIVI : 1;
  for (let i = 0; i < tentativi; i++) {
    const passi = tentativo(), p = punteggio(passi, o);
    if (p > massimoPunti + 1e-9) { migliori = [passi]; massimoPunti = p; }
    else if (p > massimoPunti - 1e-9) migliori.push(passi);
  }
  let passi = migliori[Math.floor(caso() * migliori.length)];
  if (o.cluster) {
    // Il cluster prende il posto di un elemento che parte e arriva sugli stessi fili, così il resto non cambia.
    const metti = p => {
      const posti = p.map((_, i) => i).filter(i => i || !o.partenza), prova = () => posti.splice(Math.floor(caso() * posti.length), 1)[0];
      while (posti.length) { const q = inserisciCluster(p, prova(), o.escluse, caso); if (q) return q; }
      return null;
    };
    let con = metti(passi);
    for (let i = 0; i < 80 && !con; i++) con = metti(tentativo());
    if (!con) return { ok: false, errore: 'cluster' };
    passi = con;
  }
  const sequenza = { passi, ripetibilita: o.ripetibilita };
  const difetti = verifica(sequenza);
  if (difetti.length) throw new Error('Sequenza non valida: ' + difetti.join('; '));
  return { ok: true, sequenza };
}

// ---- Verifica --------------------------------------------------------------

export const lunghezza = seq => quantiElementi(seq.passi);

/** Elenco dei difetti strutturali; vuoto se la sequenza è valida. */
export function verifica({ passi, ripetibilita }) {
  if (!passi.length) return ['vuota'];
  const e = elementi(passi), difetti = [];
  if (e.some(x => !x)) return ['elemento sconosciuto'];
  for (let i = 1; i < e.length; i++)
    if (e[i - 1].uscita !== e[i].ingresso) difetti.push(`salto tra ${i} e ${i + 1}`);
  let consecutivi = 0;
  passi.forEach((p, i) => {
    consecutivi = p.collegamento ? consecutivi + 1 : 0;
    if (p.collegamento && !FAMIGLIA[e[i].famiglia].collegamento) difetti.push(`collegamento non ammesso in ${i + 1}`);
    if (consecutivi > MAX_COLLEGAMENTI) difetti.push(`troppi collegamenti in ${i + 1}`);
  });
  if (passi[0].collegamento || passi.at(-1).collegamento) difetti.push('collegamento agli estremi');
  if (!seRipetibile(e, ripetibilita)) difetti.push('non ripetibile');
  return difetti;
}

function seRipetibile(e, modo) {
  const inizio = e[0].ingresso, fine = e.at(-1).uscita;
  return modo === 'ciclo' ? fine === inizio : modo === 'opposto' ? fine === specchia(inizio) : true;
}

/** Seconda passata speculare, da eseguire dopo una sequenza "opposto". */
export const secondaPassata = seq => seq.passi.map(p => ({ ...p, id: elementoSpeculare(ELEMENTO[p.id]).id }));

// ---- Sostituzione ----------------------------------------------------------

function applica(seq, i, id) {
  const nuovo = ELEMENTO[id], dopo = seq.passi[i + 1];
  const tronca = !!dopo && ELEMENTO[dopo.id].ingresso !== nuovo.uscita;
  const passi = seq.passi.slice(0, tronca ? i + 1 : undefined);
  passi[i] = { ...passi[i], id };
  // Un collegamento non può restare in coda.
  if (tronca) while (passi.at(-1).collegamento) passi.pop();
  const perdeRipetibilita = !seRipetibile(elementi(passi), seq.ripetibilita);
  return {
    id, tronca, perdeRipetibilita,
    rimossi: lunghezza(seq) - quantiElementi(passi),
    sequenza: { ...seq, passi, ripetibilita: perdeRipetibilita ? 'nessuna' : seq.ripetibilita },
  };
}

/**
 * Alternative per la posizione i. Quelle con tronca o perdeRipetibilita
 * vanno confermate dall'utente; `sequenza` è già il risultato valido.
 */
export function alternative(seq, i) {
  const attuale = ELEMENTO[seq.passi[i].id];
  return CATALOGO
    .filter(e => e.id !== attuale.id
      && (!seq.passi[i].collegamento || FAMIGLIA[e.famiglia].collegamento)
      && (i === 0 || e.ingresso === attuale.ingresso))
    .map(e => applica(seq, i, e.id))
    // Il primo elemento può partire da un altro stato solo se il seguito resta intatto.
    .filter(a => !a.tronca || ELEMENTO[a.id].ingresso === attuale.ingresso)
    .filter(a => clusterIntatti(a.sequenza.passi));
}
