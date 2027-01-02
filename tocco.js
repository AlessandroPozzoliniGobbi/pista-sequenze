// Due dita sul disegno: avvicinano, spostano e girano. Con il disegno ingrandito un dito solo lo trascina.
import { giraScritte } from './animazione.js';

const ZONE = '.traccia, .campo, .zoom:not(.esempio)';
const MASSIMO = 6, SOGLIA = 12; // ingrandimento massimo; gradi prima che il disegno cominci a girare
const viste = new WeakMap(); // svg -> { m: matrice, scala, gradi }
let gesto = null, finito = 0, centra = null, attuale = null;

const gradi = a => ((a + 540) % 360) - 180;
const origine = svg => { const t = svg.style.transform; svg.style.transform = 'none'; const { left, top } = svg.getBoundingClientRect(); svg.style.transform = t; return [left, top]; };

function applica(svg, v) {
  viste.set(svg, v); attuale = svg;
  svg.style.transformOrigin = '0 0';
  svg.style.transform = v.m.toString();
  svg.closest(ZONE).classList.add('mossa');
  giraScritte(svg, v.gradi);
  if (!centra) {
    centra = document.createElement('button');
    centra.className = 'centra'; centra.textContent = 'Centra'; centra.dataset.a = 'centra';
  }
  const posto = svg.closest('dialog') ?? document.body;
  if (centra.parentNode !== posto) posto.append(centra);
}

/** Rimette il disegno dritto e a grandezza normale. */
export function azzeraVista(svg = attuale) {
  centra?.remove(); gesto = null; attuale = null;
  if (!svg || !viste.has(svg)) return;
  viste.delete(svg);
  svg.style.transform = '';
  svg.closest(ZONE)?.classList.remove('mossa');
  giraScritte(svg, 0);
}

const due = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, d: Math.hypot(t[1].clientX - t[0].clientX, t[1].clientY - t[0].clientY), a: Math.atan2(t[1].clientY - t[0].clientY, t[1].clientX - t[0].clientX) * 180 / Math.PI });
function comincia(svg, dita) {
  const v = viste.get(svg) ?? { m: new DOMMatrix(), scala: 1, gradi: 0 };
  const p = dita.length > 1 ? due(dita) : { x: dita[0].clientX, y: dita[0].clientY };
  gesto = { svg, v, p, da: origine(svg), dita: dita.length, gira: 0, mosso: gesto?.mosso ?? false };
}
function trasforma({ svg, v, p, da: [ox, oy] }, q, scala, giro) {
  const m = new DOMMatrix().translate(q.x - ox, q.y - oy).rotate(giro).scale(scala / v.scala).translate(ox - p.x, oy - p.y).multiply(v.m);
  applica(svg, { m, scala, gradi: gradi(v.gradi + giro) });
}

addEventListener('touchstart', e => {
  const zona = e.target.closest?.(ZONE), svg = zona?.querySelector('.disegno');
  const dita = [...e.touches].filter(t => zona?.contains(t.target)).slice(0, 2);
  if (svg && (dita.length === 2 || viste.has(svg))) comincia(svg, dita);
}, { passive: true });

addEventListener('touchmove', e => {
  if (!gesto || e.touches.length < gesto.dita) return;
  if (e.cancelable) e.preventDefault(); else return void (gesto = null); // la pagina sta già scorrendo
  if (gesto.dita === 1) {
    const q = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (Math.hypot(q.x - gesto.p.x, q.y - gesto.p.y) > 6) gesto.mosso = true;
    if (gesto.mosso) trasforma(gesto, q, gesto.v.scala, 0);
    return;
  }
  gesto.mosso = true;
  const q = due(e.touches), giro = gradi(q.a - gesto.p.a);
  if (!gesto.gira && Math.abs(giro) > SOGLIA) gesto.gira = Math.sign(giro) * SOGLIA;
  trasforma(gesto, q, Math.min(MASSIMO, Math.max(.8, gesto.v.scala * q.d / gesto.p.d)), gesto.gira ? giro - gesto.gira : 0);
}, { passive: false });

const termina = e => {
  if (!gesto) return;
  const { svg, mosso } = gesto;
  if (mosso) finito = e.timeStamp;
  if (e.touches.length && viste.has(svg)) return comincia(svg, [...e.touches].slice(0, 2)); // un dito è rimasto giù
  gesto = null;
  const v = viste.get(svg);
  if (v && v.scala < 1.08 && Math.abs(v.gradi) < 6) azzeraVista(svg);
};
addEventListener('touchend', termina); addEventListener('touchcancel', termina);
// Alla fine di un gesto il telefono può generare un tocco: non deve aprire un elemento.
addEventListener('click', e => { if (finito && e.timeStamp - finito < 350 && e.target.closest?.(ZONE)) { e.stopPropagation(); e.preventDefault(); } }, true);
// Sul computer: due dita sul touchpad, oppure Ctrl e rotella.
addEventListener('wheel', e => {
  const svg = e.ctrlKey && e.target.closest?.(ZONE)?.querySelector('.disegno');
  if (!svg) return;
  e.preventDefault();
  const v = viste.get(svg) ?? { m: new DOMMatrix(), scala: 1, gradi: 0 }, p = { x: e.clientX, y: e.clientY };
  const scala = Math.min(MASSIMO, Math.max(1, v.scala * Math.exp(-e.deltaY / 200)));
  if (scala === 1 && !v.gradi) return azzeraVista(svg);
  trasforma({ svg, v, p, da: origine(svg) }, p, scala, 0);
}, { passive: false });

// Se il dito scivola un po', il telefono scarta il tocco. Finché resta sul pulsante e niente scorre, vale lo stesso.
let premuto = null, scorso = -Infinity;
addEventListener('scroll', e => { scorso = e.timeStamp; }, { capture: true, passive: true });
addEventListener('touchstart', e => {
  const b = e.target.closest?.('[data-a], header a'), { clientX: x, clientY: y } = e.touches[0];
  premuto = b && e.touches.length === 1 && !e.target.closest(ZONE) && e.timeStamp - scorso > 150 ? { b, x, y, quando: e.timeStamp } : null;
}, { passive: true });
addEventListener('touchcancel', () => { premuto = null; });
addEventListener('touchend', e => {
  const p = premuto, { clientX: x, clientY: y } = e.changedTouches[0];
  premuto = null;
  // Un touchend che non si può annullare è quello di un dito scivolato: il click non arriverà.
  if (!p || e.cancelable || Math.hypot(x - p.x, y - p.y) > 24 || scorso > p.quando || !p.b.contains(document.elementFromPoint(x, y))) return;
  p.b.click();
}, { passive: false });
