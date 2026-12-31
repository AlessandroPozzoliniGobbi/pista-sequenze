// Dal disegno sullo schermo a un'immagine PNG da condividere: testata, traccia ed elenco degli elementi.
const LARGO = 1080, COLORI = { L: '#1D5BE0', R: '#D02B35' }, NOTTE = '#0C2340';
const TESTI = 'Figtree, system-ui, sans-serif', SIGLE = '"JetBrains Mono", ui-monospace, monospace';

const carica = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** svg: il disegno; righe: [{ numero, nome, entra, esce }]. Restituisce un Blob PNG. */
export async function immagine(svg, { titolo, sotto, righe, nota }) {
  const [ghiaccio] = await Promise.all([carica('ghiaccio.svg').catch(() => null),
    ...[`800 58px ${TESTI}`, `500 30px ${TESTI}`, `700 26px ${SIGLE}`].map(f => document.fonts.load(f).catch(() => {}))]);
  const c = document.createElement('canvas').getContext('2d');
  const scrivi = (t, x, y, font, colore, lato = 'left') => { c.font = font; c.fillStyle = colore; c.textAlign = lato; c.fillText(t, x, y); };
  const spezza = (t, largo) => { // va a capo tra le parole, al massimo due righe
    const out = [''];
    for (const p of t.split(' ')) c.measureText(`${out.at(-1)} ${p}`).width > largo && out.at(-1) ? out.push(p) : out[out.length - 1] = `${out.at(-1)} ${p}`.trim();
    return out.slice(0, 2);
  };

  c.font = `800 58px ${TESTI}`;
  const titoli = spezza(titolo, LARGO - 120), cima = 150 + titoli.length * 62;
  const { width: l, height: a } = svg.viewBox.baseVal;
  const elenco = 400, spazio = LARGO - elenco - 70;
  const altoRiga = righe.length > 16 ? 82 : 100;
  const scala = Math.min(spazio / l, 2100 / a), corpo = Math.max(a * scala, righe.length * altoRiga + 40, 700);
  const alto = Math.round(cima + corpo + 60 + (nota ? 60 : 0));
  c.canvas.width = LARGO; c.canvas.height = alto;
  c.textBaseline = 'middle';

  c.fillStyle = '#E6EFF5'; c.fillRect(0, 0, LARGO, alto);
  if (ghiaccio) for (let y = 0; y < alto; y += LARGO * 900 / 480) c.drawImage(ghiaccio, 0, y, LARGO, LARGO * 900 / 480);
  const luce = c.createRadialGradient(LARGO * .85, -60, 0, LARGO * .85, -60, LARGO * .8);
  luce.addColorStop(0, '#2B5C8C'); luce.addColorStop(1, NOTTE);
  c.fillStyle = luce; c.fillRect(0, 0, LARGO, cima);
  titoli.forEach((t, i) => scrivi(t, 60, 78 + i * 62, `800 58px ${TESTI}`, '#fff'));
  scrivi(sotto, 60, cima - 52, `500 30px ${TESTI}`, '#B4C6DA');

  // Disegno
  c.save();
  c.translate(30 + (spazio - l * scala) / 2, cima + 20 + (corpo - a * scala) / 2);
  c.scale(scala, scala);
  const colore = n => COLORI[n.classList.contains('R') ? 'R' : 'L'];
  // La linea va su un foglio a parte, dove i tratti all'indietro si possono ritagliare senza toccare il ghiaccio.
  const l2 = Object.assign(document.createElement('canvas'), { width: LARGO, height: alto }).getContext('2d');
  l2.setTransform(c.getTransform());
  l2.lineCap = l2.lineJoin = 'round';
  for (const p of svg.querySelectorAll('.linea path')) {
    l2.strokeStyle = colore(p); l2.lineWidth = p.getAttribute('stroke-width'); l2.stroke(new Path2D(p.getAttribute('d')));
  }
  const ritaglio = svg.querySelector('.ritaglio');
  l2.globalCompositeOperation = 'destination-out'; l2.lineCap = 'butt';
  l2.lineWidth = parseFloat(ritaglio.style.strokeWidth); l2.setLineDash(ritaglio.style.strokeDasharray.split(/[ ,]+/).map(parseFloat));
  for (const p of ritaglio.children) l2.stroke(new Path2D(p.getAttribute('d')));
  c.save(); c.resetTransform(); c.drawImage(l2.canvas, 0, 0); c.restore();
  for (const n of svg.querySelectorAll('[transform]:not(use)')) {
    const m = n.transform.baseVal.consolidate().matrix;
    c.save();
    c.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    c.fillStyle = colore(n);
    if (n.matches('.freccia')) c.fill(new Path2D(n.getAttribute('d')));
    else if (n.matches('text')) scrivi(n.textContent, 0, 0, `700 12px ${SIGLE}`, colore(n), 'center');
    else {
      const cerchio = n.matches('circle') ? n : n.querySelector('circle:not(.tocco)'), incerto = n.classList.contains('provvisoria');
      c.beginPath(); c.arc(0, 0, cerchio.getAttribute('r'), 0, 7);
      if (incerto) { c.fillStyle = '#E6EFF5'; c.fill(); c.strokeStyle = colore(n); c.lineWidth = 1.5; c.setLineDash([3, 2]); c.stroke(); } else c.fill();
      const t = n.querySelector('text');
      if (t) scrivi(t.textContent, 0, .5, `700 11px ${SIGLE}`, incerto ? colore(n) : '#fff', 'center');
    }
    c.restore();
  }
  c.restore();

  // Elenco, nello stesso ordine del disegno: la partenza è in basso
  const x = LARGO - elenco - 10, primo = cima + 20 + (corpo + righe.length * altoRiga) / 2 - altoRiga / 2;
  righe.forEach((r, i) => {
    const y = primo - i * altoRiga;
    c.fillStyle = COLORI[r.entra[0]];
    c.beginPath(); c.arc(x, y - 14, r.numero === '+' ? 15 : 23, 0, 7); c.fill();
    scrivi(r.numero, x, y - 13, `800 24px ${TESTI}`, '#fff', 'center');
    scrivi(r.nome, x + 42, y - 16, `700 32px ${TESTI}`, '#0E1F33');
    scrivi(r.entra, x + 42, y + 21, `700 25px ${SIGLE}`, COLORI[r.entra[0]]);
    scrivi('→', x + 115, y + 20, `500 25px ${TESTI}`, '#526173');
    scrivi(r.esce, x + 150, y + 21, `700 25px ${SIGLE}`, COLORI[r.esce[0]]);
  });
  if (nota) scrivi(nota, 60, alto - 48, `500 28px ${TESTI}`, '#526173');
  return new Promise((ok, no) => c.canvas.toBlob(b => b ? ok(b) : no(new Error('immagine vuota')), 'image/png'));
}

/** Immagine verticale da storia (1080 x 1920): titolo, traccia con i nomi, legenda e logo. */
export async function locandina(svg, { titolo, sotto, nota }) {
  const A = 1920, [ghiaccio, logo] = await Promise.all([carica('ghiaccio.svg').catch(() => null), carica('icone/icona-192.png').catch(() => null),
    ...[`800 92px ${TESTI}`, `600 32px ${TESTI}`, `700 26px ${SIGLE}`].map(f => document.fonts.load(f).catch(() => {}))]);
  const c = Object.assign(document.createElement('canvas'), { width: LARGO, height: A }).getContext('2d');
  const scrivi = (t, x, y, font, colore, lato = 'left') => { c.font = font; c.fillStyle = colore; c.textAlign = lato; c.fillText(t, x, y); };
  c.textBaseline = 'middle';
  c.fillStyle = '#E6EFF5'; c.fillRect(0, 0, LARGO, A);
  if (ghiaccio) c.drawImage(ghiaccio, 0, 0, LARGO, LARGO * 900 / 480);

  // Testata: il bordo è una curva, come il taglio di una lama
  let corpo = 104; // il titolo si rimpicciolisce finché sta in due righe
  let righe;
  do { corpo -= 4; c.font = `800 ${corpo}px ${TESTI}`; righe = ['']; for (const p of titolo.split(' ')) c.measureText(`${righe.at(-1)} ${p}`).width > LARGO - 140 && righe.at(-1) ? righe.push(p) : righe[righe.length - 1] = `${righe.at(-1)} ${p}`.trim(); }
  while (corpo > 44 && (righe.length > 2 || righe.some(r => c.measureText(r).width > LARGO - 140)));
  righe = righe.slice(0, 3);
  const cima = 190 + righe.length * corpo * 1.02;
  const luce = c.createRadialGradient(LARGO * .9, -80, 0, LARGO * .9, -80, LARGO * .95);
  luce.addColorStop(0, '#3A78B0'); luce.addColorStop(1, NOTTE);
  c.fillStyle = luce; c.beginPath(); c.moveTo(0, 0); c.lineTo(LARGO, 0); c.lineTo(LARGO, cima - 70); c.quadraticCurveTo(LARGO * .55, cima + 70, 0, cima - 20); c.fill();
  righe.forEach((r, i) => scrivi(r, 68, 108 + i * corpo * 1.02, `800 ${corpo}px ${TESTI}`, '#fff'));
  scrivi(sotto, 70, 108 + righe.length * corpo * 1.02 - 8, `600 32px ${TESTI}`, '#B9D0E6');

  // Traccia
  const { width: l, height: a } = svg.viewBox.baseVal, spazio = [40, cima + 50, LARGO - 80, A - 230 - cima - 50 - (nota ? 50 : 0)];
  const scala = Math.min(spazio[2] / l, spazio[3] / a);
  const colore = n => COLORI[n.classList.contains('R') ? 'R' : 'L'];
  const strato = tinta => { // la linea intera su un foglio a parte, con i tratti all'indietro ritagliati
    const x = Object.assign(document.createElement('canvas'), { width: LARGO, height: A }).getContext('2d');
    x.translate(spazio[0] + (spazio[2] - l * scala) / 2, spazio[1] + (spazio[3] - a * scala) / 2); x.scale(scala, scala);
    x.lineCap = x.lineJoin = 'round';
    for (const p of svg.querySelectorAll('.linea path')) { x.strokeStyle = tinta ?? colore(p); x.lineWidth = p.getAttribute('stroke-width'); x.stroke(new Path2D(p.getAttribute('d'))); }
    const r = svg.querySelector('.ritaglio');
    x.globalCompositeOperation = 'destination-out'; x.lineCap = 'butt'; x.lineWidth = parseFloat(r.style.strokeWidth); x.setLineDash(r.style.strokeDasharray.split(/[ ,]+/).map(parseFloat));
    for (const p of r.children) x.stroke(new Path2D(p.getAttribute('d')));
    return x;
  };
  c.drawImage(strato('#fff').canvas, 4, 5);
  c.globalAlpha = .22; c.drawImage(strato(NOTTE).canvas, -2.5, -3); c.globalAlpha = 1;
  const linea = strato();
  c.drawImage(linea.canvas, 0, 0);
  c.save(); c.setTransform(linea.getTransform());
  for (const n of svg.querySelectorAll('[transform]:not(use)')) {
    const m = n.transform.baseVal.consolidate().matrix;
    c.save(); c.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    if (n.matches('.freccia')) { c.fillStyle = colore(n); c.fill(new Path2D(n.getAttribute('d'))); }
    else if (n.matches('text')) scrivi(n.textContent, 0, 0, `700 11px ${SIGLE}`, colore(n), 'center');
    else {
      const cerchio = n.matches('circle') ? n : n.querySelector('circle:not(.tocco)'), incerto = n.classList.contains('provvisoria');
      c.beginPath(); c.arc(0, 0, cerchio.getAttribute('r'), 0, 7); c.fillStyle = incerto ? '#E6EFF5' : colore(n); c.fill();
      if (incerto) { c.strokeStyle = colore(n); c.lineWidth = 1.5; c.setLineDash([3, 2]); c.stroke(); c.setLineDash([]); }
      for (const t of n.querySelectorAll('text')) {
        if (t.matches('.cifra')) { scrivi(t.textContent, 0, .5, `700 11px ${SIGLE}`, incerto ? colore(n) : '#fff', 'center'); continue; }
        const x = +t.getAttribute('x'), y = +t.getAttribute('y'), lato = { start: 'left', middle: 'center', end: 'right' }[t.style.textAnchor];
        c.font = `700 12px ${TESTI}`; c.textAlign = lato; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = '#E6EFF5'; c.strokeText(t.textContent, x, y);
        scrivi(t.textContent, x, y, `700 12px ${TESTI}`, '#0E1F33', lato);
      }
    }
    c.restore();
  }
  c.restore();

  // Piede: logo e legenda
  if (nota) scrivi(nota, LARGO / 2, A - 218, `600 30px ${TESTI}`, '#3C4F63', 'center');
  const y = A - 104;
  if (logo) { c.save(); c.beginPath(); c.roundRect(68, y - 48, 96, 96, 24); c.clip(); c.drawImage(logo, 68, y - 48, 96, 96); c.restore(); }
  scrivi('Sequenze', 186, y, `800 44px ${TESTI}`, '#0E1F33');
  const voce = (x, testo, tinta, tratti) => { c.strokeStyle = tinta; c.lineWidth = 8; c.lineCap = tratti ? 'butt' : 'round'; c.setLineDash(tratti ? [12, 8] : []); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 50, y); c.stroke(); c.setLineDash([]); scrivi(testo, x + 66, y, `600 28px ${TESTI}`, '#3C4F63'); };
  voce(462, 'sinistro', COLORI.L); voce(660, 'destro', COLORI.R); voce(838, 'indietro', '#3C4F63', true);
  return new Promise((ok, no) => c.canvas.toBlob(b => b ? ok(b) : no(new Error('immagine vuota')), 'image/png'));
}
