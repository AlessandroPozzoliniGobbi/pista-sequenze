// Quando compare il fantasmino e che cosa dice. Il disegno e i movimenti stanno in mascotte.js.
import { A, DA, Fantasmino, PASSAGGI, campana, dolce, fermo, mischia, spinge, tra } from './mascotte.js';
import { riassumi } from './statistiche.js';

const L = 60; // larghezza in punti
const ATTESA = [60, 180], INDECISO = 20, PARLA = .25; // secondi tra una comparsa e l'altra, secondi fermi sul generatore, quante volte parla
const caso = a => a[Math.floor(Math.random() * a.length)];

// ---- Che cosa dice: { testo, tasto, a, v }. a e v sono l'azione dell'app che il pulsante esegue. ----

const SALUTI = ['Ciao! Oggi lavoriamo sui fili?', 'Ciao! Il ghiaccio è pronto.', 'Si pattina? Comincia dal riscaldamento.'];
const IDEE = [
  { testo: 'Un’idea: una per il piede debole?', tasto: 'Prova “Piede debole”', a: 'preset', v: 'debole' },
  { testo: 'Si comincia con calma?', tasto: 'Prova “Riscaldamento”', a: 'preset', v: 'riscaldamento' },
  { testo: 'Tre turni difficili di fila?', tasto: 'Prova un cluster', a: 'preset', v: 'cluster' },
];
export function dopoIlVoto(esito, prove) {
  if (prove % 10 === 0) return { testo: `${prove} prove! Che costanza.` };
  return { facile: { testo: 'Troppo comoda? La stessa, un po’ più difficile?', tasto: 'Rendila più difficile', a: 'difficolta', v: '1' },
    giusta: { testo: 'Bella! Ne facciamo un’altra?', tasto: 'Generane un’altra', a: 'genera', v: '' },
    difficile: { testo: 'Tosta, eh? La stessa, un po’ più facile?', tasto: 'Rendila più facile', a: 'difficolta', v: '-1' } }[esito];
}
/** Un consiglio dalle prove fatte, oppure null se non c'è niente di utile da dire. nomi: id famiglia → nome. */
export function daiNumeri(diario, da, nomi) {
  const t = riassumi(diario, da);
  if (t.prove < 3) return null;
  const { L: s, R: d } = t.piede, meno = s < d ? 'L' : 'R';
  if (Math.min(s, d) < .8 * Math.max(s, d)) return { testo: `Destro ${d}, sinistro ${s}. Pareggiamo?`, tasto: `Genera per il ${meno === 'L' ? 'sinistro' : 'destro'}`, a: 'generaPiede', v: meno };
  if (t.mai.length) return { testo: `${nomi(t.mai[0])}: ancora mai in pista. Vediamo com’è?`, tasto: 'Apri la scheda', a: 'scheda', v: `${t.mai[0]}::L-FO` };
  return null;
}
export function paginaVuota(vista, sezione, cartella) {
  if (cartella) return { testo: 'Qui non c’è ancora niente.', tasto: 'Crea una sequenza', a: 'nuovaSequenza', v: cartella };
  if (vista === 'storico' && sezione === 'preferite') return { testo: 'Tocca la stella di una sequenza e la ritrovi qui.' };
  return { testo: 'Qui il ghiaccio è ancora liscio.', tasto: 'Crea una sequenza', a: 'vai', v: 'genera' };
}

// ---- Dove e quando ------------------------------------------------------------------------------

/**
 * stato(): { accesa, vista, occupata, avviso, diario, da, nomi, sezione, cartella }, letto ogni volta dall'app.
 * ricordo: oggetto che l'app conserva; qui dentro c'è il giorno dell'ultimo saluto.
 */
export function avviaComparse({ stato, ricordo, conserva }) {
  const calma = matchMedia('(prefers-reduced-motion: reduce)'), dette = new Set(); // ogni frase una volta per apertura
  let scena = null, prossima, indeciso, arrivo;
  const puo = (conAvviso = false) => { const s = stato(); return s.accesa && !calma.matches && document.visibilityState === 'visible' && !s.occupata && (conAvviso || !s.avviso); };
  const largo = () => Math.min(innerWidth, 480);

  function togli() { if (!scena) return; scena.viva = false; scena.strato.remove(); scena = null; }

  /** Mette in scena: si aggiunge alla pagina solo adesso e si toglie alla fine, così nel resto del tempo non pesa. */
  async function recita(bordo, atto, { taglia, sopra, conAvviso } = {}) {
    togli();
    const strato = document.createElement('div'), att = document.createElement('div'), mia = { viva: true, strato, parla: false, via: false };
    strato.id = 'mascotte'; strato.style.height = taglia ? `${bordo}px` : ''; att.className = 'omino'; att.style.top = `${bordo - L * .97}px`; att.setAttribute('aria-hidden', 'true');
    strato.append(att); document.body.append(strato); scena = mia;
    if (sopra) { strato.popover = 'manual'; strato.showPopover(); } // sopra il foglio aperto
    const omino = new Fantasmino(att), W = largo(), vista = stato().vista; let orologio = 0;
    const mostra = q => {
      const x = q.x, y = q.y ?? 0; att.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`; omino.posa(q);
      omino.traccia(orologio, x + L / 2, y, L / 100, taglia || (q.alto ?? 0) > 6 && Math.abs(q.rot ?? 0) < 40);
    };
    const corri = (T, f) => new Promise(fine => {
      let t = 0, prima;
      requestAnimationFrame(function passo(ora) {
        const s = stato();
        if (mia.viva && (s.vista !== vista || (sopra ? !s.foglio : !puo(conAvviso)))) togli();
        if (!mia.viva) return fine(false);
        const dt = Math.min(.05, prima === undefined ? 0 : (ora - prima) / 1000); prima = ora; t += dt; orologio += dt;
        f(Math.min(t, T)); t < T && !(mia.parla && mia.via) ? requestAnimationFrame(passo) : fine(true);
      });
    });
    await atto({ W, mostra, corri, mia });
    if (scena === mia) togli();
  }
  const specchio = W => q => ({ ...q, x: W - L - q.x, sguardo: -(q.sguardo ?? 18), giro: -(q.giro ?? 0), rot: -(q.rot ?? 0), piega: -(q.piega ?? 0), px: -(q.px ?? 3) });

  function passa(come = caso(Object.keys(PASSAGGI))) {
    const bordo = scegliBordo(come), P = PASSAGGI[come];
    if (bordo === null) return;
    return recita(bordo, ({ W, mostra, corri }) => {
      const lato = Math.random() < .5 ? q => q : specchio(W), k = W / 390, dx = P.taglia ? (Math.random() - .5) * (W - 180) : 0;
      return corri(P.T, t => { const q = P.f(t); q.x = q.x * k + dx; mostra(lato(q)); });
    }, { taglia: P.taglia });
  }
  /** Entra, frena, apre il popup, aspetta e se ne va dall'altra parte. */
  function parla(cosa, bordo, { aDestra = false, ...resto } = {}) {
    if (dette.has(cosa.testo)) return; dette.add(cosa.testo);
    return recita(bordo, async ({ W, mostra, corri, mia }) => {
      const X = 14, lato = aDestra ? specchio(W) : q => q;
      const sosta = t => ({ ...fermo(t), x: X, sguardo: 26 + 6 * Math.sin(t * .9), alto: 9 * campana(t, .1, .5), sy: 1 + .02 * Math.sin(t * 3.2) - .09 * campana(t, .45, .75) });
      if (!await corri(1.5, t => {
        const v = 1 - (1 - t / 1.5) ** 3, x = tra(DA, X, v), q = spinge(t), f = dolce(t, .7, 1.25) * (1 - dolce(t, 1.25, 1.5));
        mostra(lato(mischia({ ...q, x, ampiezza: 1 - dolce(t, .4, .9), piega: q.piega * (1 - v) - 9 * f, rot: -5 * f, neve: (t - .85) / .6 }, { ...sosta(0), x }, dolce(t, 1.1, 1.5))));
      })) return;
      const b = document.createElement('div'); b.className = 'fumetto'; b.setAttribute('role', 'status');
      b.style.bottom = `${mia.strato.clientHeight - bordo + 8}px`; b.style[aDestra ? 'right' : 'left'] = `${X + L + 8}px`; b.style.transformOrigin = aDestra ? '100% 100%' : '0 100%';
      b.append(Object.assign(document.createElement('p'), { textContent: cosa.testo }));
      if (cosa.tasto) { const p = Object.assign(document.createElement('button'), { textContent: cosa.tasto }); p.dataset.a = cosa.a; p.dataset.v = cosa.v; b.append(p); }
      mia.strato.append(b); mia.parla = true;
      if (!await corri(cosa.tasto ? 7 : 5, t => mostra(lato(sosta(t))))) return;
      mia.parla = false; b.classList.add('via'); setTimeout(() => b.remove(), 200);
      await corri(2.4, t => mostra(lato({ ...mischia(sosta(5 + t), spinge(t), dolce(t, 0, .5)), x: X + (W + 15 - X) * (t / 2.4) ** 2 })));
    }, resto);
  }

  const cima = e => e?.getBoundingClientRect().top;
  const fascia = () => scrollY < 4 && stato().vista === 'genera' ? document.querySelector('#traccia').getBoundingClientRect().bottom || null : null;
  const pulsante = () => cima(document.querySelector('main .lancio .principale')) ?? null;
  const fondo = () => innerHeight - 14;
  /** Un bordo a caso su cui pattinare: la fascia in alto, il pulsante principale, i riquadri visibili o il fondo dello schermo. */
  function scegliBordo(come) {
    const su = come === 'curve' || come === 'salta' ? 190 : 130;
    const riquadri = [...document.querySelectorAll('main :is(.riga, .dati, .numeri, .segmenti)')].map(cima).filter(y => y > su && y < innerHeight - 70);
    const p = pulsante(), bordi = [...riquadri.length ? [caso(riquadri)] : [], ...p ? [p] : [fondo()], ...come === 'attraversa' || come === 'tunnel' || come === 'sbircia' ? [fascia()].filter(Boolean) : []];
    return come === 'spunta' ? p ?? fondo() + 14 : caso(bordi);
  }

  function programma(tra = ATTESA[0] + Math.random() * (ATTESA[1] - ATTESA[0])) {
    clearTimeout(prossima);
    prossima = setTimeout(async () => {
      const { vista } = stato();
      if (scena || !puo() || !['genera', 'storico', 'statistiche', 'schede', 'impostazioni'].includes(vista)) return programma(20);
      const idea = vista === 'genera' && Math.random() < PARLA && pulsante() && IDEE.find(x => !dette.has(x.testo));
      await (idea ? parla(idea, pulsante(), { aDestra: true }) : passa());
      programma();
    }, tra * 1000);
  }
  function aspettaIndecisione() {
    clearTimeout(indeciso);
    if (stato().vista === 'genera' && !dette.has(IDEE[0].testo)) indeciso = setTimeout(() => { if (!scena && puo() && pulsante()) parla(IDEE[0], pulsante(), { aDestra: true }); }, INDECISO * 1000);
  }

  // Un tocco fuori dal popup o uno scorrimento lo chiudono subito. Il tocco arriva comunque a ciò che c'è sotto.
  const tocco = e => { if (scena?.parla && !e.target.closest?.('.fumetto')) scena.via = true; aspettaIndecisione(); };
  addEventListener('pointerdown', tocco, { passive: true, capture: true });
  addEventListener('keydown', aspettaIndecisione);
  addEventListener('scroll', () => { if (scena) scena.parla ? scena.via = true : togli(); aspettaIndecisione(); }, { passive: true });
  addEventListener('resize', togli);
  addEventListener('click', e => { if (e.target.closest?.('.fumetto button')) togli(); });
  aspettaIndecisione(); programma();

  return {
    /** All'apertura: un saluto al giorno. */
    saluta() {
      const oggi = new Date().toDateString();
      const alto = fascia(), dove = alto ?? pulsante(); // sugli schermi bassi la fascia non c'è
      if (ricordo.saluto === oggi || scena || !puo() || dove === null) return;
      ricordo.saluto = oggi; conserva(); parla({ testo: caso(SALUTI) }, dove, { aDestra: !alto });
    },
    /** Sul bordo del foglio della guida, la prima volta. */
    guida() {
      const foglio = document.querySelector('#foglio'); ricordo.saluto = new Date().toDateString(); conserva();
      if (!HTMLElement.prototype.showPopover || !stato().accesa || calma.matches) return;
      setTimeout(() => foglio.open && parla({ testo: 'Ciao! Blu il sinistro, rosso il destro.' }, cima(foglio), { aDestra: true, sopra: true }), 500);
    },
    /** Dopo il voto, in piedi sul messaggio "Voto salvato". */
    voto(esito) {
      clearTimeout(arrivo);
      arrivo = setTimeout(() => { const a = document.querySelector('#avviso'); if (!a.hidden && puo(true)) { const c = dopoIlVoto(esito, stato().diario.length); dette.delete(c.testo); parla(c, cima(a), { conAvviso: true }); } }, 500);
    },
    /** A ogni cambio di pagina. */
    pagina() {
      togli(); clearTimeout(arrivo); aspettaIndecisione();
      arrivo = setTimeout(() => {
        const s = stato(); if (!puo()) return;
        const niente = document.querySelector('main .niente') ?? (s.vista === 'statistiche' && !s.diario.length ? document.querySelector('main .vuoto') : null);
        if (niente) return parla(paginaVuota(s.vista, s.sezione, s.cartella), Math.min(niente.getBoundingClientRect().bottom + 150, fondo()));
        const c = s.vista === 'statistiche' && daiNumeri(s.diario, s.da, s.nomi);
        if (c) parla(c, fondo());
      }, 900);
    },
    togli, passa, parla,
  };
}
