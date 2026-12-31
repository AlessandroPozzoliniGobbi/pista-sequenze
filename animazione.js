// Movimento sul disegno: la traccia intera che si disegna da sola, oppure un elemento alla volta.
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
  const scritte = [...svg.querySelectorAll('[transform]')].map(nodo => {
    const { e, f } = nodo.transform.baseVal[0].matrix;
    const vicino = campioni.reduce((m, c) => { const d = (c[0] - e) ** 2 + (c[1] - f) ** 2; return d < m[0] ? [d, c[2]] : m; }, [Infinity, 0]);
    return { nodo, a: vicino[1] };
  });
  // Un elemento va dalla metà del filo d'ingresso alla metà del filo d'uscita, dove stanno le frecce.
  const frecce = scritte.filter(x => x.nodo.classList.contains('freccia')).map(x => x.a);
  const confini = [0, ...frecce.slice(1, -1), totale];
  // Copia della linea, usata per mettere in evidenza l'elemento del momento.
  const sopra = svg.insertBefore(svg.querySelector('.linea').cloneNode(true), svg.querySelector('.linea').nextSibling);
  sopra.setAttribute('class', 'adesso');
  const evidenza = [...sopra.children].map((p, i) => ({ ...pezzi[i], p }));
  const m = { totale, pezzi, evidenza, scritte, confini };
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

// Fa correre la lama da una distanza all'altra e chiama passa(distanza, punto) a ogni fotogramma.
function corri(svg, { da, a, velocita, minimo, massimo, attesa, passa }) {
  const { pezzi } = misura(svg), scala = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
  const durata = Math.min(massimo, Math.max(minimo, (a - da) * scala / velocita));
  const lama = svg.appendChild(document.createElementNS(SVG, 'circle'));
  lama.setAttribute('r', 6 / scala);
  let attivo = true, inizio = null;
  const fine = () => { if (attivo) { attivo = false; lama.remove(); passa(a); } };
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
  corri(svg, { da: 0, a: totale, velocita: VELOCE, minimo: 3000, massimo: 14000, attesa: 300, passa(L, q) {
    mostra(pezzi, 0, L);
    for (const x of scritte) x.nodo.classList.toggle('attesa', x.a > L);
    if (q && segue) scrollTo(0, altezza(svg, q.y) - innerHeight / 2);
  } });
}

/** Disegna lentamente l'elemento i: quelli già fatti restano sbiaditi, i successivi nascosti. */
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
  const punto = s => { const x = pezzi.findLast(x => x.da <= s); return x.p.getPointAtLength(s - x.da).y; };
  const centro = altezza(svg, (punto(da) + punto(a)) / 2);
  scrollTo({ top: centro - (innerHeight - spazioSotto) / 2, behavior: fermo() ? 'instant' : 'smooth' });
  if (fermo()) return passa(a);
  corri(svg, { da, a, velocita: LENTA, minimo: 1500, massimo: 6000, attesa: 450, passa });
}

/** Esce dal passo per passo e rimostra la traccia intera. */
export function rimostra(svg) {
  ferma();
  const { totale, pezzi, evidenza, scritte } = misura(svg);
  svg.classList.remove('guidato');
  mostra(pezzi, 0, totale); mostra(evidenza, 0, 0);
  for (const x of scritte) x.nodo.classList.remove('attesa', 'fatta');
}
