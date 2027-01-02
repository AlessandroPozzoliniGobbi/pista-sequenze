// Il fantasmino. Colori presi dall'app: azzurro e blu delle tracce, blu notte della testata, grigi del ghiaccio.
// Ogni fotogramma è calcolato da una posa: niente fotogrammi disegnati a mano, quindi i movimenti si fondono.
// Riquadro 100 x 100, le lame toccano y = 97.
const RAD = Math.PI / 180;
export const dolce = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * u * (u * (6 * u - 15) + 10); };
export const tra = (a, b, u) => a + (b - a) * u;
export const campana = (t, a, b) => t <= a || t >= b ? 0 : Math.sin((t - a) / (b - a) * Math.PI);

const RIPOSO = { x: 0, y: 0, alto: 0, rot: 0, sguardo: 18, sx: 1, sy: 1, piega: 0, scala: 1, occhi: 1, px: 3, py: 0, passo: 0, ampiezza: 0, raccolto: 0, giro: 0, neve: -1, onda: 0 };

export class Fantasmino {
  constructor(dove) {
    dove.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id="f-corpo" cx=".34" cy=".22" r=".95"><stop offset="0" stop-color="#C3DAFF"/><stop offset=".38" stop-color="#78ABFF"/><stop offset=".72" stop-color="#4A86F2"/><stop offset="1" stop-color="#1D5BE0"/></radialGradient>
        <linearGradient id="f-ferro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#C9D6E0"/><stop offset="1" stop-color="#7B93AB"/></linearGradient>
        <linearGradient id="f-occhio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCEBF8"/><stop offset=".4" stop-color="#fff"/></linearGradient>
      </defs>
      <g data-p="segno" fill="none" stroke="#4A86F2" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${[.15, .35, .6].map(o => `<path opacity="${o}"/>`).join('')}</g>
      <ellipse data-p="ombra" cx="50" cy="97.500" rx="38" ry="2.600" fill="#06182B"/>
      <g data-p="tutto">
        ${[0, 1].map(i => `<g data-p="piede${i}"><path d="M-9 66V89M9 66V89" stroke="#8CA3BA" stroke-width="5" stroke-linecap="round"/><path d="M-16 88H12Q15.500 88 15.500 84.500Q15.500 82 18 82Q21 82 21 86Q21 97 11 97H-16Q-20.500 97 -20.500 92.500T-16 88Z" fill="url(#f-ferro)" stroke="#34506F" stroke-width="1.200"/></g>`).join('')}
        <g data-p="corpo"><path data-p="dietro" fill="#0C2340"/><path data-p="telo" fill="url(#f-corpo)"/><path data-p="pieghe" fill="none" stroke="#1D5BE0" stroke-width="2.200" stroke-linecap="round" opacity=".4"/>
          <path d="M17 42C20 31 28 24 38 21" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" opacity=".6"/><circle cx="15" cy="51" r="2.300" fill="#fff" opacity=".6"/>
          ${[0, 1].map(i => `<ellipse data-p="guancia${i}" rx="6.500" ry="4" fill="#FF7C82" opacity=".6"/>`).join('')}
          ${[0, 1].map(i => `<g data-p="occhio${i}"><ellipse rx="11" ry="13" fill="url(#f-occhio)"/><g data-p="pupilla${i}"><circle r="6.400" fill="#0C2340"/><circle cx="2" cy="-2.400" r="2.200" fill="#fff"/></g></g>`).join('')}</g>
      </g><g data-p="neve" fill="#fff" stroke="#9CC4E0" stroke-width=".8">${'<circle/>'.repeat(8)}</g></svg>`;
    this.scia = [];
    this.p = {}; dove.querySelectorAll('[data-p]').forEach(e => this.p[e.dataset.p] = e);
  }
  posa(q) {
    q = { ...RIPOSO, ...q }; const { p } = this, a = q.sguardo, f = n => n.toFixed(2);
    p.ombra.setAttribute('opacity', f(.2 * Math.max(.15, 1 - q.alto / 60))); p.ombra.setAttribute('transform', `translate(50 0) scale(${f(q.scala * (1 - q.alto / 160))} 1) translate(-50 0)`);
    p.tutto.setAttribute('transform', `translate(0 ${f(-q.alto)}) translate(50 97) rotate(${f(q.rot)}) scale(${f(q.scala)}) translate(-50 -97)`);
    p.corpo.setAttribute('transform', `translate(50 97) skewX(${f(q.piega)}) scale(${f(q.sx)} ${f(q.sy)}) translate(-50 -97)`);
    // Il telo gira davvero: le onde dell'orlo scorrono da un lato all'altro con lo sguardo.
    const orlo = []; for (let k = 0; k < 8; k++) { const g = ((a * 1 + k * 45 + 22) % 360 + 540) % 360 - 180; if (Math.abs(g) < 84) orlo.push(50 + 44 * Math.sin(g * RAD)); }
    const xs = [6, ...orlo.sort((m, n) => m - n), 94], fondo = 68; let d = `M6 ${fondo}V49C6 23 25 8 50 8S94 23 94 49V${fondo}`, pieghe = '';
    for (let i = xs.length - 1; i > 0; i--) { const w = xs[i] - xs[i - 1], m = (xs[i] + xs[i - 1]) / 2, giu = Math.min(17, w * .75) + 1.6 * Math.sin(q.onda + i * 1.7) * Math.min(1, w / 14); d += `C${f(xs[i] - w * .12)} ${f(fondo + giu * 1.05)} ${f(xs[i - 1] + w * .12)} ${f(fondo + giu * 1.05)} ${f(xs[i - 1])} ${fondo}`; if (i > 1 && xs[i - 1] > 12 && xs[i - 1] < 88) pieghe += `M${f(xs[i - 1])} ${fondo - 1}q${f((50 - xs[i - 1]) * .05)} -6 ${f((50 - xs[i - 1]) * .07)} -11`; }
    p.telo.setAttribute('d', d + 'Z'); p.pieghe.setAttribute('d', pieghe || 'M0 0'); p.dietro.setAttribute('d', `M9 64H91Q90 75 72 75.500H28Q10 75 9 64Z`);
    for (const i of [0, 1]) {
      const su = i ? 1 : -1, g = (a + su * 24) * RAD, c = Math.cos(g), v = c > .06;
      p['occhio' + i].setAttribute('visibility', v ? 'visible' : 'hidden'); if (v) { p['occhio' + i].setAttribute('transform', `translate(${f(50 + 36 * Math.sin(g))} 42) scale(${f(Math.min(1, c * 1.12))} ${f(Math.max(.07, q.occhi))})`); p['pupilla' + i].setAttribute('transform', `translate(${f(q.px)} ${f(q.py)})`); }
      const h = (a + su * 47) * RAD, k = Math.cos(h); p['guancia' + i].setAttribute('visibility', k > .1 ? 'visible' : 'hidden'); p['guancia' + i].setAttribute('transform', `translate(${f(50 + 39 * Math.sin(h))} 57) scale(${f(Math.max(.1, k))} 1)`);
      // Piedi: spinta alternata; nei giri ruotano intorno all'asse e uno si raccoglie.
      const s = Math.sin(q.passo + i * Math.PI), spinta = Math.max(0, s) ** 1.5 * q.ampiezza, verso = Math.sin(a * RAD) / Math.sqrt(Math.sin(a * RAD) ** 2 + .05);
      const lung = Math.sign(verso || 1) * Math.max(.34, Math.abs(verso) * 1.08), dir = Math.sign(lung), x = 50 + su * tra(23, 7, q.raccolto) * Math.cos(q.giro * RAD);
      p['piede' + i].setAttribute('transform', `translate(${f(x - dir * spinta * 7)} ${f(-spinta * 9 - (i ? q.raccolto * 9 : 0))}) scale(${f(lung)} 1) rotate(${f(spinta * 20)} 0 90)`);
    }
    [...p.neve.children].forEach((c, i) => { const n = q.neve, ok = n >= 0 && n < 1, l = (i % 2 ? 1 : -1) * (12 + i * 5.5); c.setAttribute('visibility', ok ? 'visible' : 'hidden'); if (ok) { c.setAttribute('cx', f(50 + l * (.5 + 1.1 * (1 - (1 - n) ** 2)))); c.setAttribute('cy', f(96 - (10 + (i * 7) % 15) * Math.sin(n * Math.PI))); c.setAttribute('r', f((1.8 + i % 3) * (1 - n * .6))); c.setAttribute('opacity', f(1 - n * n)); } });
  }
  /** La traccia sul ghiaccio: gli ultimi 0,9 secondi, più chiara verso la coda. x, y: dove toccano le lame, in punti dello schermo; k: punti dello schermo per unità del disegno. */
  traccia(t, x, y, k, aria) {
    const { scia } = this; scia.push({ t, x, y, aria }); while (t - scia[0].t > .9) scia.shift();
    const pezzi = ['', '', '']; let prima = null;
    for (const p of scia) {
      const i = Math.min(2, Math.max(0, Math.floor((.9 - (t - p.t)) / .3))), q = `${(50 + (p.x - x) / k).toFixed(1)} ${(96 + (p.y - y) / k).toFixed(1)}`;
      if (!p.aria && prima && Math.abs(p.x - prima.x) < 60) pezzi[i] += `M${prima.q}L${q}`;
      prima = p.aria ? null : { x: p.x, q };
    }
    [...this.p.segno.children].forEach((e, i) => e.setAttribute('d', pezzi[i] || 'M0 0'));
  }
}
const batte = t => { const u = t % 3.3; return u > 3.12 ? Math.abs(Math.cos((u - 3.12) / .18 * Math.PI)) : 1; };
export const spinge = (t, f = 1) => ({ passo: t * 6.3 * f, ampiezza: 1, onda: t * 7, piega: 5 + 1.5 * Math.sin(t * 6.3 * f), alto: 1.2 + 1.2 * Math.sin(t * 12.6 * f), rot: 2 * Math.sin(t * 6.3 * f) });
const molla = (t, forza, freq = 13, freno = 5) => t < 0 ? 0 : forza * Math.exp(-freno * t) * Math.cos(freq * t);

// Ogni passaggio: durata in secondi e posa al tempo t, entrando da sinistra. x è il bordo sinistro su uno schermo largo 390.
export const DA = -75, A = 405;
export const PASSAGGI = {
  attraversa: { T: 5, f(t) { const u = t / 5; return { ...spinge(t), x: tra(DA, A, u + .012 * Math.sin(u * Math.PI * 10)), occhi: batte(t + 1.2), sguardo: 18 - 26 * campana(t, 2, 3.4) }; } },
  curve: { T: 6.6, f(t) {
    const u = t / 6.6, o = u * Math.PI * 3.5, su = Math.sin(o), lontano = (1 - Math.cos(o)) / 2; // su > 0: si allontana
    return { x: tra(DA, A, u), y: -62 * lontano, scala: 1 - .2 * lontano, sguardo: 20 + 42 * su, rot: -9 * su, piega: 6 * Math.cos(o), passo: o * 1.2, ampiezza: .45, onda: t * 6, occhi: batte(t + .6) }; } },
  gira: { T: 5.6, f(t) {
    const g = dolce(t, 1.5, 4), dentro = dolce(t, 1.3, 1.9) * (1 - dolce(t, 3.7, 4.2)), s = spinge(t);
    return { ...s, x: tra(DA, A, t / 5.6), sguardo: 18 + 1080 * g, giro: 1080 * g, raccolto: dentro, ampiezza: 1 - dentro, sx: 1 - .07 * dentro - .05 * campana(t, 1.1, 1.6) * -1, sy: 1 + .07 * dentro - .09 * campana(t, 1.05, 1.55) - .07 * campana(t, 3.95, 4.4), piega: s.piega * (1 - dentro), rot: 3 * dentro * Math.sin(t * 7), alto: 1 + 2 * dentro, occhi: t > 4.2 && t < 4.4 ? .1 : 1, px: 3, neve: (t - 4) / .6 }; } },
  salta: { T: 5, f(t) {
    const v = t > 1.9 && t < 2.75, u = (t - 1.9) / .85, s = spinge(t), fermo = dolce(t, 1.2, 1.6) * (1 - dolce(t, 3, 3.5)), giu = campana(t, 1.45, 1.95);
    return { ...s, x: tra(DA, A, t / 5), ampiezza: 1 - fermo, raccolto: v ? Math.sin(u * Math.PI) ** .5 * .9 : 0, alto: v ? 260 * u * (1 - u) : 0, sguardo: 18 + 360 * dolce(t, 1.95, 2.72), giro: 360 * dolce(t, 1.95, 2.72), sy: 1 - .2 * giu + (v ? .1 * Math.cos(u * Math.PI) ** 2 : 0) - molla(t - 2.75, .17, 15, 6) * (t > 2.75), sx: 1 + .14 * giu - (v ? .06 : 0) + molla(t - 2.75, .12, 15, 6) * (t > 2.75), piega: v ? 0 : s.piega * (1 - fermo), rot: v ? -5 + 10 * u : 0, py: giu * -3, occhi: t > 3 ? batte(t) : 1, neve: (t - 2.75) / .6 }; } },
  cade: { T: 7.2, f(t) {
    const trema = dolce(t, .8, 1.7) * (1 - dolce(t, 1.85, 2)), giu = Math.min(1, Math.max(0, (t - 1.9) / .42)) ** 2, su = dolce(t, 4, 4.55), terra = giu * (1 - su), k = t - 2.32, s = spinge(t, 1 + .9 * trema);
    const x = t < 1.9 ? tra(DA, 148, t / 1.9) : 148 + 56 * (1 - Math.exp(-2.1 * (t - 1.9))) + 95 * Math.max(0, t - 5.5) ** 2, via = dolce(t, 5.4, 5.9), gira = t > 2.4 && t < 4;
    const rot = 12 * trema * Math.sin(t * 15) + terra * (-80 + molla(k, 12, 15, 5)) + (t > 4.5 ? 8 * Math.exp(-5 * (t - 4.5)) * Math.sin(13 * (t - 4.5)) : 0), scossa = campana(t, 4.75, 5.35);
    return { ...s, x, rot, alto: 31 * Math.sin(Math.abs(rot) * RAD) + 16 * campana(t, 1.9, 2.32) + 12 * campana(t, 4, 4.6) + (gira ? 5 * Math.abs(molla(k, 1, 9, 4)) : 0), ampiezza: t < 1.9 ? 1 : terra > .5 ? .55 : via, passo: terra > .5 ? t * 11 : s.passo, piega: (t < 1.8 ? s.piega : 5 * via), sguardo: 18 - 18 * dolce(t, 1.9, 2.3) + 18 * via + 24 * scossa * Math.sin(t * 32), sx: 1 + (k > 0 ? molla(k, .1, 16, 6) : 0), sy: 1 - .12 * campana(t, 4.5, 4.8), occhi: gira ? tra(.75, 1, 0) : scossa > .1 ? .15 : trema > .3 ? 1.12 : batte(t), px: gira ? 4 * Math.cos(t * 11) : 3 * (1 - scossa), py: gira ? 4.5 * Math.sin(t * 11) : 0, neve: t < 4 ? k / .8 : (t - 4.6) / .5 }; } },
  tunnel: { T: 7, f(t) { const b = t > 3.4, u = b ? (t - 3.6) / 3.4 : t / 3.2; return { ...spinge(t, 1.25), x: tra(DA, A, u), sguardo: b ? 18 - 34 * campana(t, 4.2, 5.6) : 18, occhi: b ? batte(t + 1.5) : 1 }; } },
  sbircia: { T: 4.6, f(t) { const e = dolce(t, 0, .7), v = dolce(t, 3.9, 4.25), d = e * (1 - v); return { x: tra(-72, -19, d) + 5 * campana(t, .5, 1), rot: 15 * d + 2 * Math.sin(t * 2.4), sguardo: 30 - 42 * dolce(t, 1.3, 1.8) + 46 * dolce(t, 2.5, 3), px: 3, occhi: batte(t + 1.2), onda: t * 4, sy: 1 + .015 * Math.sin(t * 5) }; } },
  spunta: { T: 4.8, taglia: true, f(t) { const e = dolce(t, 0, .65), salto = campana(t, 3.7, 4.25), g = dolce(t, 3.95, 4.5); return { x: 165, y: tra(62, 16, e) + tra(0, 50, g) - 15 * salto - 6 * campana(t, .45, .95), sguardo: 18 - 46 * dolce(t, 1.1, 1.6) + 46 * dolce(t, 2.3, 2.9) - 18 * dolce(t, 3.2, 3.5), sy: 1 + .07 * campana(t, .1, .6) - .07 * campana(t, 3.4, 3.8), occhi: batte(t + 1), onda: t * 4 }; } },
};
export const fermo = t => ({ onda: t * 3, sy: 1 + .018 * Math.sin(t * 3.2), sx: 1 - .012 * Math.sin(t * 3.2), alto: 0, sguardo: 14 + 9 * Math.sin(t * .9), rot: 1.4 * Math.sin(t * 1.6), occhi: batte(t) });
export const mischia = (a, b, u) => { const r = {}, x = { ...RIPOSO, ...a }, y = { ...RIPOSO, ...b }; for (const k in x) r[k] = tra(x[k], y[k], u); r.neve = (u < .5 ? x : y).neve; return r; };
