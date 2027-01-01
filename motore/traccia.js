// Disegno: da una sequenza a un'unica traccia sul ghiaccio. Solo geometria, senza interfaccia.
// Unità arbitrarie, y verso l'alto, partenza in basso. Gli spostamenti laterali sono positivi a sinistra della marcia.
import { ELEMENTO, curva } from './catalogo.js';

const PASSO = 130; // distanza costante tra due elementi lungo la curva
const DUE_PIEDI = ['mohawk', 'choctaw'];
const SENZA_TRACCIA = ['progressive']; // ritirato: resta solo nelle sequenze già salvate

/** Vero se la forma è provvisoria, perché manca la traccia ufficiale. */
export const provvisoria = e => SENZA_TRACCIA.includes(e.famiglia);

// Da che lato della curva si appoggia l'altro piede: -1 esterno, 1 interno (arriva incrociato).
const DI_FIANCO = { chasse: -1, crossover: 1, crossroll: 1 };

// Spazio in più lungo la curva per i twizzle con tanti giri: ogni cuspide oltre la quarta ne aggiunge un po'.
const LARGO = 19, ingombro = e => e.giri ? Math.max(0, 2 * e.giri - 4) * LARGO : 0;

const segno = stato => curva(stato) === 'CCW' ? 1 : -1;
// Con p = 3 la spalla si stacca dalla curva senza salti di curvatura: niente spigoli dove comincia la cuspide.
const sfuma = (u, w, h, p = 3) => h * Math.max(0, 1 - Math.abs(u) / w) ** p;
// Profilo della cuspide a distanza u dalla punta. Dal lato interno della curva la spalla è ampia, come nei
// template dei tre; dal lato esterno il filo piega al contrario solo vicino alla punta, come nel controtre.
const cuspide = (u, h, interna) => sfuma(u, interna ? 62 : 42, h);

/**
 * passi: [{ id }], già concatenati. Restituisce
 * - tratti:   [{ piede, punti, direzione, giri }], uno nuovo a ogni cambio di piede; direzione è F o B all'inizio
 *             e si inverte a ogni indice di punti elencato in giri; un twizzle vale tutto come F
 * - elementi: [{ punto, fuori }], uno per passo; fuori è la direzione libera in cui mettere il numero
 * - fili:     [{ stato, punto, angolo, fuori }], uno per ogni filo tra due elementi (angolo in radianti)
 * - curve:    [{ verso, raggio, lunghezza }]
 */
export function traccia(passi) {
  const el = passi.map(p => ELEMENTO[p.id]);

  // 1. Curve: ne comincia una nuova solo quando il verso si inverte.
  const curve = [{ verso: segno(el[0].ingresso), dentro: [] }];
  el.forEach((e, i) => {
    const c = curve.at(-1), verso = segno(e.uscita);
    if (verso === c.verso) c.dentro.push(i);
    else { c.cambio = i; curve.push({ verso, dentro: [] }); }
  });

  // 2. Posizioni: n elementi dividono la semicirconferenza in n + 1 parti; chi inverte la curva sta sul confine.
  const posti = [];
  let s = 0, y = 0;
  for (const c of curve) {
    const parti = c.dentro.length + 1;
    c.inizio = s;
    const intervallo = Math.max(2, parti) * PASSO / parti;
    let extra = 0;
    c.dentro.forEach((i, k) => { const q = ingombro(el[i]); posti[i] = s + intervallo * (k + 1) + extra + q / 2; extra += q; });
    c.lunghezza = intervallo * parti + extra;
    s += c.lunghezza;
    if (c.cambio !== undefined) posti[c.cambio] = s;
    c.raggio = c.lunghezza / Math.PI;
    c.y = y + c.raggio; // centro, sull'asse verticale
    y += 2 * c.raggio;
  }
  const fine = s;
  const curvaIn = s => curve.find(c => s <= c.inizio + c.lunghezza) ?? curve.at(-1);
  const angolo = s => { const c = curvaIn(s), a = (s - c.inizio) / c.raggio; return c.verso > 0 ? a : Math.PI - a; };
  const punto = (s, lato = 0) => {
    const c = curvaIn(s), a = (s - c.inizio) / c.raggio, r = c.raggio - c.verso * lato;
    return [c.verso * r * Math.sin(a), c.y - r * Math.cos(a)];
  };
  const versore = (s, lato) => [-Math.sin(angolo(s)) * lato, Math.cos(angolo(s)) * lato];

  // 3. Elementi: ognuno modifica la traccia solo intorno al proprio posto.
  const tratto = stato => ({ piede: stato[0], direzione: stato[2], giri: [], punti: [] });
  const tratti = [tratto(el[0].ingresso)], gira = () => tratti.at(-1).giri.push(tratti.at(-1).punti.length - 1);
  const linea = (da, a, lato = () => 0) => {
    const n = Math.max(1, Math.ceil((a - da) / 2));
    for (let k = 0; k <= n; k++) { const s = da + (a - da) * k / n; tratti.at(-1).punti.push(punto(s, lato(s))); }
  };
  const elementi = [], fili = [];
  let da = 0, prima = 0;
  const filo = (stato, a) => {
    const m = (prima + a) / 2;
    fili.push({ stato, punto: punto(m), angolo: angolo(m), fuori: versore(m, -segno(stato)) });
    prima = a;
  };
  el.forEach((e, i) => {
    const c = posti[i], entra = segno(e.ingresso), esce = segno(e.uscita);
    const verso = e.senso === 'CCW' ? 1 : e.senso ? -1 : 0; // la cuspide punta dal lato verso cui si ruota
    // Le due metà arrivano alla stessa altezza, altrimenti la punta si spezza.
    const altezza = verso === entra || verso === esce ? 21 : 18;
    const punta = prima => s => verso * cuspide(s - c, altezza, verso === (prima ? entra : esce));
    let dopo = c;
    filo(e.ingresso, c);

    if (DUE_PIEDI.includes(e.famiglia)) {
      // Due tratti. Nel mohawk aperto non si incrociano; nel mohawk chiuso e nel choctaw sì.
      const incrocio = e.variante === 'closed' || e.famiglia === 'choctaw' ? 9 : 0;
      const sale = (u, h) => verso * h * Math.max(0, (50 - u) / (50 + incrocio)) ** 3;
      linea(da, c - 50);
      linea(c - 50, c + incrocio, s => sale(c - s, incrocio ? 18 : 11));
      tratti.push(tratto(e.uscita));
      linea(c - incrocio, dopo = c + 50, s => sale(s - c, 20));
    } else if (e.famiglia === 'twizzle') {
      const n = 2 * e.giri, largo = LARGO; // due cuspidi per giro
      const m = k => c + largo * (k + .5 - n / 2), ampia = 34; // la prima e l'ultima spalla si raccordano alla curva
      const dente = (k, w, p) => s => verso * sfuma(s - m(k), w, 11, p);
      // Linea continua per tutto il twizzle, anche nei mezzi giri all'indietro.
      linea(da, m(0) - ampia); if (e.ingresso[2] === 'B') gira(); linea(m(0) - ampia, m(0), dente(0, ampia));
      for (let k = 0; k < n - 1; k++) { linea(m(k), m(k) + largo / 2, dente(k, largo / 2, 2)); linea(m(k) + largo / 2, m(k + 1), dente(k + 1, largo / 2, 2)); }
      linea(m(n - 1), dopo = m(n - 1) + ampia, dente(n - 1, ampia)); if (e.uscita[2] === 'B') gira();
    } else if (e.famiglia === 'loop') {
      const spalla = s => verso * sfuma(s - c, 45, 15);
      linea(da, c - 45); linea(c - 45, c, spalla);
      const P = [[0, 15], [30, 45], [24, 59], [0, 59], [-24, 59], [-30, 45], [0, 15]]; // due curve di Bézier
      for (const o of [0, 3]) for (let k = 1; k <= 24; k++) {
        const t = k / 24, m = 1 - t;
        const b = j => m ** 3 * P[o][j] + 3 * m * m * t * P[o + 1][j] + 3 * m * t * t * P[o + 2][j] + t ** 3 * P[o + 3][j];
        tratti.at(-1).punti.push(punto(c + b(0), verso * b(1)));
      }
      linea(c, dopo = c + 45, spalla);
    } else if (verso) {
      linea(da, c - 62); linea(c - 62, c, punta(true)); if (e.ingresso[2] !== e.uscita[2]) gira(); linea(c, dopo = c + 62, punta(false));
    } else if (DI_FIANCO[e.famiglia]) {
      // L'altro piede si appoggia di fianco e rientra quando la prima linea è finita: le due non si incrociano.
      const inizio = c - 22, lungo = 84;
      linea(da, c + 8);
      tratti.push(tratto(e.uscita));
      linea(inizio, dopo = inizio + lungo, s => { const t = (s - inizio) / lungo; return DI_FIANCO[e.famiglia] * entra * 15 * (1 - t) ** 2 * (1 + 2 * t); });
    } else if (e.ingresso[0] !== e.uscita[0]) {
      linea(da, c + 8); // appoggio dell'altro piede: forma provvisoria
      tratti.push(tratto(e.uscita));
      linea(c - 8, dopo = c + 52, s => esce * sfuma(s - c + 8, 60, 9));
    } else linea(da, c);
    da = dopo;
    elementi.push({ punto: punto(c), fuori: versore(c, -(verso || entra)) });
  });
  linea(da, fine);
  filo(el.at(-1).uscita, fine);
  return { tratti, elementi, fili, curve: curve.map(({ verso, raggio, lunghezza }) => ({ verso, raggio, lunghezza })) };
}
