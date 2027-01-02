// Movimento sul disegno: la traccia intera che si disegna da sola, un elemento alla volta, e l'inquadratura.
const SVG = 'http://www.w3.org/2000/svg';
const VELOCE = .26, LENTA = .1; // pixel sullo schermo al millisecondo
const fermo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let ferma = () => {};
/** Porta subito alla fine il movimento in corso, se c'è. */
export const completa = () => ferma();

// Misura il disegno una volta sola: pezzi di linea in fila, scritte e confini degli elementi in distanza dalla partenza.
const misure = new WeakMap();
function misura(svg) {
  if (misure.has(svg)) return misure.get(svg);
  let totale = 0;
  const campioni = [];
  const pezzi = [...svg.querySelectorAll('.linea path')].map(p => {
    const lungo = p.getTotalLength(), x = { p, da: totale, lungo };
    for (let l = 0; l <= lungo; l += 6) { const q = p.getPointAtLength(l); campioni.push([q.x, q.y, totale + l]); }
    totale += lungo;
    return x;
  });
  const scritte = [...svg.querySelectorAll('[transform]:not(use)')].map(nodo => {
    const { e, f } = nodo.transform.baseVal[0].matrix;
    const vicino = campioni.reduce((m, c) => { const d = (c[0] - e) ** 2 + (c[1] - f) ** 2; return d < m[0] ? [d, c[2]] : m; }, [Infinity, 0]);
    return { nodo, a: vicino[1], base: nodo.getAttribute('transform') };
  });
  // Un elemento va dalla metà del filo d'ingresso alla metà del filo d'uscita, dove stanno le frecce.
  const frecce = scritte.filter(x => x.nodo.classList.contains('freccia')).map(x => x.a);
  const confini = [0, ...frecce.slice(1, -1), totale];
  // Copia della linea, usata per mettere in evidenza l'elemento del momento.
  const sopra = svg.insertBefore(svg.querySelector('.linea').cloneNode(true), svg.querySelector('.linea').nextSibling);
  sopra.setAttribute('class', 'adesso');
  sopra.removeAttribute('id');
  const evidenza = [...sopra.children].map((p, i) => ({ ...pezzi[i], p }));
  const { width, height } = svg.viewBox.baseVal;
  const unita = +scritte[0].base.match(/scale\(([\d.]+)/)[1]; // unità del disegno per pixel, a grandezza normale
  const m = { totale, pezzi, evidenza, scritte, confini, campioni, unita, intero: [0, 0, width, height] };
  mostra(evidenza, 0, 0);
  misure.set(svg, m);
  return m;
}

// Rende visibile solo il tratto della linea tra due distanze.
function mostra(pezzi, da, a) {
  for (const x of pezzi) {
    const i = Math.max(0, da - x.da), f = Math.min(x.lungo, a - x.da);
    const stato = f <= i ? 'no' : i === 0 && f === x.lungo ? 'si' : `${i} ${f}`;
    if (stato === x.stato) continue;
    x.stato = stato;
    x.p.style.visibility = stato === 'no' ? 'hidden' : '';
    x.p.style.strokeDasharray = stato === 'no' || stato === 'si' ? '' : `${f - i} ${x.lungo + 50}`;
    x.p.style.strokeDashoffset = -i;
  }
}

// ---- Inquadratura: per i disegni che riempiono un riquadro invece di scorrere con la pagina ----

const pixelPerUnita = (svg, [, , l, a]) => { const r = svg.getBoundingClientRect(); return Math.min(r.width / l, r.height / a); };

function applica(svg, box) {
  const { scritte, unita, gradi } = misura(svg), p = pixelPerUnita(svg, box);
  svg.setAttribute('viewBox', box.map(n => n.toFixed(2)).join(' '));
  const s = Math.min(unita * p, 1.6) / p; // le scritte crescono con lo zoom, ma non oltre 1,6 volte
  for (const x of scritte) x.nodo.setAttribute('transform', x.base.replace(/scale\([^)]*\)/, `scale(${s.toFixed(3)})`) + raddrizza(x, gradi));
}

// Con il disegno girato a mano, numeri e scritte restano dritti.
const raddrizza = (x, gradi) => gradi && !x.nodo.classList.contains('freccia') ? ` rotate(${-gradi.toFixed(1)})` : '';
export function giraScritte(svg, gradi) {
  const m = misura(svg);
  m.gradi = gradi;
  for (const x of m.scritte) if (!x.nodo.classList.contains('freccia')) x.nodo.setAttribute('transform', x.nodo.getAttribute('transform').replace(/ rotate.*$/, '') + raddrizza(x, gradi));
}

const riquadro = (svg, i) => {
  const { campioni, confini } = misura(svg), q = campioni.filter(c => c[2] >= confini[i] && c[2] <= confini[i + 1]);
  const xs = q.map(c => c[0]), ys = q.map(c => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const l = Math.max(230, x1 - x0 + 130), a = Math.max(180, y1 - y0 + 90);
  return [(x0 + x1 - l) / 2, (y0 + y1 - a) / 2, l, a];
};

const inMoto = new WeakMap();
/** Avvicina la vista all'elemento i, oppure mostra tutto il disegno se i è null. */
export function inquadra(svg, i, durata = 700) {
  const { intero } = misura(svg), da = svg.getAttribute('viewBox').split(' ').map(Number), a = i === null ? intero : riquadro(svg, i);
  const turno = {};
  inMoto.set(svg, turno);
  if (fermo() || !durata) return applica(svg, a);
  let inizio = null;
  const quadro = ora => {
    if (inMoto.get(svg) !== turno || !svg.isConnected) return;
    inizio ??= ora;
    const t = Math.min(1, (ora - inizio) / durata), k = 1 - (1 - t) ** 3;
    applica(svg, da.map((n, j) => n + (a[j] - n) * k));
    if (t < 1) requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}

/** Avvicina la vista all'elemento i e ne mette in evidenza i fili d'entrata e d'uscita. */
export function primoPiano(svg, i) {
  const { totale, pezzi, evidenza, scritte, confini } = misura(svg);
  svg.classList.add('guidato', 'primo-piano');
  mostra(pezzi, 0, totale); mostra(evidenza, confini[i], confini[i + 1]);
  const frecce = scritte.filter(x => x.nodo.classList.contains('freccia')), sigle = scritte.filter(x => x.nodo.matches('text'));
  for (const x of scritte) x.nodo.classList.add('fatta');
  svg.querySelector(`.posto[data-i="${i}"]`).classList.remove('fatta');
  [['entra', i], ['esce', i + 1]].forEach(([parola, k]) => {
    const t = sigle[k].nodo;
    t.classList.remove('fatta'); frecce[k].nodo.classList.remove('fatta');
    t.innerHTML = `<tspan class="verso" x="0" dy="-.35em">${parola}</tspan><tspan x="0" dy="1.15em">${t.textContent}</tspan>`; // su due righe, così sta nel riquadro
  });
  inquadra(svg, i, 900);
}

// Fa correre la lama da una distanza all'altra e chiama passa(distanza, punto) a ogni fotogramma.
function corri(svg, { da, a, scala, velocita, minimo, massimo, attesa, passa }) {
  const { pezzi } = misura(svg);
  const durata = Math.min(massimo, Math.max(minimo, (a - da) * scala / velocita));
  const lama = svg.appendChild(document.createElementNS(SVG, 'circle'));
  lama.setAttribute('r', 6 / scala);
  let attivo = true, inizio = null;
  const fine = () => { if (attivo) { attivo = false; lama.remove(); svg.classList.remove('in-moto'); passa(a); } };
  const quadro = ora => {
    if (!attivo) return;
    if (!svg.isConnected || !svg.checkVisibility()) return fine();
    inizio ??= ora + attesa;
    const t = Math.min(1, Math.max(0, (ora - inizio) / durata));
    const L = da + (a - da) * (t - Math.sin(2 * Math.PI * t) / (4 * Math.PI)); // parte e arriva dolcemente
    const x = pezzi.findLast(x => x.da <= L), q = x.p.getPointAtLength(L - x.da);
    lama.setAttribute('cx', q.x); lama.setAttribute('cy', q.y);
    lama.setAttribute('class', `lama ${x.p.classList.contains('R') ? 'R' : 'L'}`);
    passa(L, q);
    t < 1 ? requestAnimationFrame(quadro) : fine();
  };
  ferma = fine;
  svg.classList.add('in-moto');
  requestAnimationFrame(quadro);
}

const altezza = (svg, y) => svg.getBoundingClientRect().top + scrollY + y * svg.getBoundingClientRect().height / svg.viewBox.baseVal.height;

/** Disegna tutta la sequenza; la pagina segue la lama finché non la si scorre a mano. */
export function disegnaTutto(svg) {
  ferma();
  if (fermo()) return;
  const { totale, pezzi, scritte } = misura(svg);
  let segue = true;
  const libera = () => { segue = false; };
  for (const e of ['wheel', 'touchmove']) addEventListener(e, libera, { passive: true, once: true });
  corri(svg, { da: 0, a: totale, scala: pixelPerUnita(svg, misura(svg).intero), velocita: VELOCE, minimo: 3000, massimo: 14000, attesa: 300, passa(L, q) {
    mostra(pezzi, 0, L);
    for (const x of scritte) x.nodo.classList.toggle('attesa', x.a > L);
    if (q && segue) scrollTo(0, altezza(svg, q.y) - innerHeight / 2);
  } });
}

/**
 * Disegna lentamente l'elemento i: quelli già fatti restano sbiaditi, i successivi nascosti.
 * Con spazioSotto scorre la pagina sopra un pannello alto così; senza, avvicina l'inquadratura.
 */
export function disegnaPasso(svg, i, spazioSotto) {
  ferma();
  const { pezzi, evidenza, scritte, confini } = misura(svg), da = confini[i], a = confini[i + 1];
  svg.classList.add('guidato');
  const passa = L => {
    mostra(pezzi, 0, da);
    mostra(evidenza, da, L);
    for (const x of scritte) {
      x.nodo.classList.toggle('attesa', x.a > L + 1);
      x.nodo.classList.toggle('fatta', x.a < da - 1);
    }
  };
  passa(da);
  const vicino = spazioSotto === undefined, scala = pixelPerUnita(svg, vicino ? riquadro(svg, i) : misura(svg).intero);
  const punto = s => { const x = pezzi.findLast(x => x.da <= s); return x.p.getPointAtLength(s - x.da).y; };
  if (vicino) inquadra(svg, i, 500);
  else scrollTo({ top: altezza(svg, (punto(da) + punto(a)) / 2) - (innerHeight - spazioSotto + document.querySelector('.barra').offsetHeight) / 2, behavior: fermo() ? 'instant' : 'smooth' });
  if (fermo()) return passa(a);
  corri(svg, { da, a, scala: vicino ? Math.min(scala, 1.2) : scala, velocita: LENTA, minimo: 1500, massimo: 6000, attesa: 450, passa });
}

/** Esce dal passo per passo e rimostra la traccia intera. */
export function rimostra(svg) {
  ferma();
  const { totale, pezzi, evidenza, scritte } = misura(svg);
  svg.classList.remove('guidato');
  mostra(pezzi, 0, totale); mostra(evidenza, 0, 0);
  for (const x of scritte) x.nodo.classList.remove('attesa', 'fatta');
}
