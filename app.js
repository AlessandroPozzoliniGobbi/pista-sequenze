// Interfaccia. Tutte le regole di pattinaggio stanno in motore/.
import * as M from './motore/index.js';
import { traccia as tracciaPrima } from './motore/traccia-prima.js';

// Proposte grafiche in prova, da 1 a 6: <html data-g="1 2 3">. Tolte le prove, restano solo quelle scelte.
const G = new Set((document.documentElement.dataset.g ?? '').split(' '));

const $ = s => document.querySelector(s);
const vista = $('#vista'), foglio = $('#foglio');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);

// ---- Memoria locale ----------------------------------------------------------

const CHIAVE = 'pista-sequenze-v1';
const MAX_STORICO = 10;
const memoria = {
  opzioni: structuredClone(M.OPZIONI_BASE),
  impostazioni: { lingua: 'it', formato: 'compatto', sequenza: 'passi', tema: 'chiaro' }, // sequenza: 'passi' | 'disegno'; tema: 'chiaro' | 'notte'
  storico: [], salvate: [], corrente: null, // corrente: id della sequenza aperta
};
try {
  const letta = JSON.parse(localStorage.getItem(CHIAVE));
  if (letta) {
    const valida = v => M.verifica(v).length === 0;
    Object.assign(memoria.opzioni, letta.opzioni);
    Object.assign(memoria.impostazioni, letta.impostazioni);
    memoria.storico = letta.storico.filter(valida);
    memoria.salvate = letta.salvate.filter(valida);
    memoria.corrente = letta.corrente;
  }
} catch { /* memoria assente o illeggibile: si parte da zero */ }

let memoriaAttiva = true;
function conserva() {
  try { localStorage.setItem(CHIAVE, JSON.stringify(memoria)); memoriaAttiva = true; }
  catch { memoriaAttiva = false; }
}
const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const trova = id => memoria.storico.find(v => v.id === id) ?? memoria.salvate.find(v => v.id === id);

// ---- Testi ---------------------------------------------------------------------

const TAG = { fili: 'Fili', direzione: 'Avanti / indietro', fluidita: 'Fluidità', varieta: 'Varietà' };
const FOCUS = { L: 'Sinistro', R: 'Destro' };
const RIPETI = { nessuna: 'Nessuna', ciclo: 'Ciclo', opposto: 'Piede opposto' };
const ERRORI = {
  partenza_esclusa: 'L’elemento di partenza è escluso nelle opzioni avanzate. Riammettilo o scegline un altro.',
  partenza_livello: 'L’elemento di partenza non esiste nella difficoltà scelta. Cambia difficoltà o partenza.',
  nessun_elemento: 'Con queste esclusioni e questa difficoltà non resta nessun elemento. Togli qualche esclusione.',
  impossibile: 'Nessuna sequenza rispetta tutte queste scelte. Togli un’esclusione, cambia la ripetibilità o attiva i collegamenti.',
};
const lingua = () => memoria.impostazioni.lingua;
const nome = e => M.nome(e, lingua());
const nomeFamiglia = id => M.FAMIGLIA[id][lingua()];
// Pieno = avanti, contorno = indietro.
const stato = s => `<span class="stato ${s[0]} ${s[2]}">${M.stato(s, memoria.impostazioni.formato, lingua())}</span>`;
const stati = e => `<span class="stati ${memoria.impostazioni.formato}">${stato(e.ingresso)}<i>→</i>${stato(e.uscita)}</span>`;
const quanti = n => `${n} element${n === 1 ? 'o' : 'i'}`;
const titoloDi = v => v.nome || (v.stile === 'step' ? 'Step sequence libera' : v.tag.map(t => TAG[t]).join(' + ') || 'Allenamento libero');

function quando(ms) {
  const d = new Date(ms), oggi = new Date(), ieri = new Date();
  ieri.setDate(ieri.getDate() - 1);
  const giorno = d.toDateString() === oggi.toDateString() ? 'Oggi' : d.toDateString() === ieri.toDateString() ? 'Ieri'
    : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  return `${giorno}, ${d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
}

// ---- Componenti ------------------------------------------------------------------

// Ogni controllo dichiara data-a="azione" e data-v="valore": vedi AZIONI.
const premi = (azione, valore, testo, attivo) =>
  `<button data-a="${azione}" data-v="${valore}" aria-pressed="${!!attivo}">${testo}</button>`;
const gruppo = (titolo, bottoni, classe = 'segmenti') => `<fieldset><legend>${titolo}</legend><div class="${classe}">${bottoni.join('')}</div></fieldset>`;
const riga = (azione, valore, testo, sotto = '', segno = '', attivo) =>
  `<button class="riga" data-a="${azione}" data-v="${valore}"${attivo === undefined ? '' : ` aria-pressed="${attivo}"`}><span>${testo}${sotto && `<small>${sotto}</small>`}</span><i aria-hidden="true">${segno}</i></button>`;
const testo = (azione, etichetta, valore = '', forte) => `<button class="testo ${forte ? 'forte' : ''}" data-a="${azione}" data-v="${valore}">${etichetta}</button>`;

// Traccia della sequenza: blu piede sinistro, rosso piede destro. Scritte e linee restano leggibili a ogni scala.
function disegno(passi, azione) {
  const t = (G.has('1') ? M.traccia : tracciaPrima)(passi), punti = t.tratti.flatMap(x => x.punti);
  const xs = punti.map(p => p[0]), ys = punti.map(p => p[1]);
  const u = Math.max(1, (Math.max(...xs) - Math.min(...xs)) / 236), margine = 46 * u; // u: unità del disegno per ogni pixel sullo schermo
  const x0 = Math.min(...xs) - margine, y0 = Math.min(...ys) - margine;
  const largo = Math.max(...xs) + margine - x0, alto = Math.max(...ys) + margine - y0;
  const P = ([x, y]) => `${(x - x0).toFixed(1)} ${(alto - y + y0).toFixed(1)}`;
  const colloca = (p, resto = '') => `transform="translate(${P(p)}) scale(${u.toFixed(3)})${resto}"`;
  const accanto = (x, px) => [x.punto[0] + x.fuori[0] * px * u, x.punto[1] + x.fuori[1] * px * u];
  // La linea si assottiglia dove la lama prende e lascia il ghiaccio.
  const lama = ({ piede, punti }) => {
    const quanto = 40 * u, passo = 8, strati = [];
    const lungo = [0];
    punti.forEach((p, i) => { if (i) lungo.push(lungo[i - 1] + Math.hypot(p[0] - punti[i - 1][0], p[1] - punti[i - 1][1])); });
    const totale = lungo.at(-1), punta = Math.min(quanto, totale / 2);
    let da = 0;
    const pezzo = (fino, spesso) => {
      let a = lungo.findIndex(x => x >= fino - 1e-6); if (a < 0) a = punti.length - 1;
      if (a > da) { strati.push(`<path class="${piede}" stroke-width="${(spesso * u).toFixed(2)}" d="M${punti.slice(da, a + 1).map(P).join('L')}"/>`); da = a; }
    };
    const largo = k => .9 + 2.9 * Math.sin(Math.PI / 2 * k);
    for (let k = 1; k <= passo; k++) pezzo(punta * k / passo, largo((k - .5) / passo));
    pezzo(totale - punta, 3.8);
    for (let k = passo; k > 0; k--) pezzo(totale - punta * (k - 1) / passo, largo((k - .5) / passo));
    return strati.join('');
  };
  const semplice = x => `<path class="${x.piede}" stroke-width="${3 * u}" d="M${x.punti.map(P).join('L')}"/>`;
  const solco = G.has('2') ? t.tratti.map(x => `<path class="solco" stroke-width="${8 * u}" d="M${x.punti.map(P).join('L')}"/>`).join('') : '';
  let n = 0;
  return `<svg class="disegno" data-passi="${passi.map(p => p.id)}" viewBox="0 0 ${largo.toFixed(1)} ${alto.toFixed(1)}" style="width:${(largo / u).toFixed()}px" role="img" aria-label="Traccia della sequenza, partenza in basso">
    <g class="solchi">${solco}</g><g class="linea">${t.tratti.map(G.has('1') ? lama : semplice).join('')}</g>
    <circle class="partenza ${M.ELEMENTO[passi[0].id].ingresso[0]}" r="5" ${colloca(t.tratti[0].punti[0])}/>
    ${t.fili.map(f => `<path class="freccia ${f.stato[0]}" d="M-6-5L6 0L-6 5Z" ${colloca(f.punto, ` rotate(${(-f.angolo * 180 / Math.PI).toFixed(1)})`)}/><text class="${f.stato[0]}" ${colloca(accanto(f, 28))} dy=".35em">${f.stato}</text>`).join('')}
    ${t.elementi.map((e, i) => {
      const el = M.ELEMENTO[passi[i].id], c = passi[i].collegamento;
      return `<g class="posto ${el.ingresso[0]} ${M.provvisoria(el) ? 'provvisoria' : ''}" ${colloca(accanto(e, 28))} data-a="${azione ? 'passo' : 'dettaglio'}" data-v="${azione ? i : el.id}">
        <circle class="tocco" r="21"/><circle r="${c ? 8 : 11}"/><text dy=".35em">${c ? '+' : ++n}</text></g>`;
    }).join('')}</svg>`;
}

// Proposta 3: la traccia si disegna dalla partenza e la pagina segue la lama. Un tocco la completa subito.
const giaViste = new Set();
let ferma = () => {};
function pattina(svg) {
  ferma();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ns = 'http://www.w3.org/2000/svg';
  let totale = 0;
  const pezzi = [...svg.querySelectorAll('.linea path')].map(p => {
    const lungo = p.getTotalLength(), x = { p, da: totale, lungo };
    totale += lungo;
    p.style.strokeDasharray = `${lungo} ${lungo + 50}`;
    p.style.visibility = 'hidden';
    return x;
  });
  // Ogni scritta compare quando la lama passa nel punto più vicino.
  const campioni = pezzi.flatMap(x => { const q = []; for (let l = 0; l <= x.lungo; l += 6) { const a = x.p.getPointAtLength(l); q.push([a.x, a.y, x.da + l]); } return q; });
  const scritte = [...svg.querySelectorAll('[transform]')].map(nodo => {
    const { e, f } = nodo.transform.baseVal[0].matrix;
    const vicino = campioni.reduce((m, c) => { const d = (c[0] - e) ** 2 + (c[1] - f) ** 2; return d < m[0] ? [d, c[2]] : m; }, [Infinity, 0]);
    nodo.classList.add('attesa');
    return { nodo, a: vicino[1] };
  });
  const scala = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
  const punta = svg.appendChild(document.createElementNS(ns, 'circle'));
  punta.setAttribute('class', 'lama'); punta.setAttribute('r', 6 / scala);
  svg.classList.add('incorso');
  const durata = Math.min(7000, Math.max(1800, totale * scala / .42));
  let inizio = null, attivo = true, segue = true;
  const cima = () => svg.getBoundingClientRect().top + scrollY;
  const inquadra = y => { if (segue) scrollTo(0, Math.max(0, cima() + y * scala - innerHeight * .5)); };
  const fino = L => {
    for (const x of pezzi) {
      const f = Math.min(x.lungo, L - x.da);
      if (f <= 0) break;
      if (x.fatto) continue;
      x.p.style.visibility = ''; x.p.style.strokeDashoffset = x.lungo - f;
      if (f === x.lungo) { x.fatto = true; x.p.style.strokeDasharray = ''; }
    }
    for (const x of scritte) if (x.a <= L) x.nodo.classList.remove('attesa');
  };
  const fine = () => { if (!attivo) return; attivo = false; fino(Infinity); punta.remove(); svg.classList.remove('incorso'); removeEventListener('wheel', libera); removeEventListener('touchmove', libera); };
  const libera = () => { segue = false; };
  addEventListener('wheel', libera, { passive: true }); addEventListener('touchmove', libera, { passive: true });
  ferma = fine;
  const quadro = ora => {
    if (!attivo || !svg.isConnected) return fine();
    inizio ??= ora + 250;
    const t = Math.min(1, Math.max(0, (ora - inizio) / durata)), L = totale * (t - Math.sin(2 * Math.PI * t) / (2 * Math.PI) * .5);
    const x = pezzi.findLast(x => x.da <= L), q = x.p.getPointAtLength(L - x.da);
    fino(L); inquadra(q.y);
    punta.setAttribute('cx', q.x); punta.setAttribute('cy', q.y); punta.classList.toggle('R', x.p.classList.contains('R')); punta.classList.toggle('L', x.p.classList.contains('L'));
    t < 1 ? requestAnimationFrame(quadro) : fine();
  };
  const p0 = pezzi[0].p.getPointAtLength(0);
  inquadra(p0.y);
  requestAnimationFrame(quadro);
}

let contenutoFoglio = null;
function apriFoglio(contenuto) {
  contenutoFoglio = contenuto;
  foglio.innerHTML = `<div class="foglio">${contenuto()}</div>`;
  if (!foglio.open) foglio.showModal();
  foglio.scrollTop = 0;
}
function ridisegnaFoglio() {
  const y = foglio.scrollTop;
  foglio.innerHTML = `<div class="foglio">${contenutoFoglio()}</div>`;
  foglio.scrollTop = y;
}
const chiudi = () => foglio.open && foglio.close();
foglio.addEventListener('click', e => { if (e.target === foglio) chiudi(); });

// ---- Viste -------------------------------------------------------------------------

let errore = null, modifica = false, appenaGenerata = false;

const VISTE = {
  genera() {
    const o = memoria.opzioni, avanzate = [];
    if (o.stile === 'step') avanzate.push('step sequence');
    if (o.escluse.length) avanzate.push(`${o.escluse.length} esclus${o.escluse.length === 1 ? 'a' : 'e'}`);
    if (o.collegamenti) avanzate.push('collegamenti attivi');
    return ['Generatore', 'Crea una sequenza per l’allenamento', `
      <h2>Lunghezza</h2>
      <div class="riga lunghezza">
        <button data-a="lunghezza" data-v="-1" aria-label="Un elemento in meno" ${o.lunghezza <= M.LUNGHEZZA_MIN ? 'disabled' : ''}>−</button>
        <output aria-live="polite">${o.lunghezza}<small>elementi</small></output>
        <button data-a="lunghezza" data-v="1" aria-label="Un elemento in più" ${o.lunghezza >= M.LUNGHEZZA_MAX ? 'disabled' : ''}>+</button></div>
      <h2>Elemento di partenza</h2>
      ${riga('scegliPartenza', '', o.partenza ? nomeFamiglia(o.partenza) : 'Qualsiasi elemento', '', '⌄')}
      ${gruppo('Focus piede', [['', 'Nessuno'], ['L', 'Sinistro'], ['R', 'Destro']].map(([v, t]) => premi('focus', v, t, (o.focus ?? '') === v)))}
      ${gruppo('Obiettivo', Object.entries(TAG).map(([v, t]) => premi('tag', v, t, o.tag.includes(v))), 'scelte due')}
      ${gruppo('Difficoltà', [premi('livello', '', 'Tutte', !o.livelli.length), ...['F', 'M', 'D'].map(l => premi('livello', l, l, o.livelli.includes(l)))])}
      ${gruppo('Ripetibilità', Object.entries(RIPETI).map(([v, t]) => premi('ripeti', v, t, o.ripetibilita === v)))}
      ${o.ripetibilita === 'ciclo' ? '<p class="nota">Finisce nello stesso stato da cui parte.</p>' : ''}
      ${o.ripetibilita === 'opposto' ? '<p class="nota">La seconda passata è speculare, sull’altro piede.</p>' : ''}
      <div class="avanzate">${riga('avanzate', '', 'Opzioni avanzate', avanzate.join(' · ') || 'Esclusioni · varianti · collegamenti', '+')}</div>
      ${errore ? `<p class="errore" role="alert">${ERRORI[errore]}</p>` : ''}
      <div class="lancio"><button class="principale" data-a="genera">Genera sequenza</button></div>`];
  },

  risultato() {
    const v = trova(memoria.corrente);
    if (!v) return ['Sequenza', 'Nessuna sequenza aperta', '<button class="principale" data-a="vai" data-v="genera">Vai al generatore</button>'];
    const intestazione = t => t && `<p class="scheda">${t}</p>`;
    const disegnata = memoria.impostazioni.sequenza === 'disegno';
    const lista = (passi, azione) => {
      if (disegnata) return disegno(passi, azione);
      let n = 0;
      const lungo = memoria.impostazioni.formato === 'esteso' ? 'lungo' : '';
      return `<ol class="${modifica && azione ? 'modifica' : ''} ${appenaGenerata ? 'entra' : ''}">` + passi.map((p, i) => {
        const e = M.ELEMENTO[p.id];
        const colore = s => s[0] === 'L' ? 'var(--sinistro)' : 'var(--destro)';
        return `<li style="--i:${i};--entra:${colore(e.ingresso)};--esce:${colore(e.uscita)}"><button class="passo ${lungo} ${p.collegamento ? 'collegamento' : ''}" data-a="${azione ? 'passo' : 'dettaglio'}" data-v="${azione ? i : p.id}">
          <span class="numero">${p.collegamento ? '+' : ++n}</span><strong>${nome(e)}</strong>${stati(e)}</button></li>`;
      }).join('') + '</ol>';
    };
    const sotto = [quanti(M.lunghezza(v)), v.focus && 'focus: ' + FOCUS[v.focus].toLowerCase(), v.ripetibilita !== 'nessuna' && RIPETI[v.ripetibilita].toLowerCase()];
    return [v.nome || 'Sequenza pronta', sotto.filter(Boolean).join(' · '), `
      ${gruppo('Vista', [premi('sequenza', 'passi', 'Passi', !disegnata), premi('sequenza', 'disegno', 'Disegno', disegnata)])}
      ${intestazione(modifica ? `Tocca ${disegnata ? 'il numero' : 'l’elemento'} da sostituire` : v.ripetibilita === 'opposto' ? 'Prima passata' : '')}
      ${G.has('3') && disegnata && !modifica ? testo('rivedi', 'Rivedi la traccia') : ''}
      ${lista(v.passi, true)}
      ${disegnata ? '<p class="nota">Partenza in basso, dal pallino. Tocca un numero per sapere che elemento è.</p>' : ''}
      ${disegnata && v.passi.some(p => M.provvisoria(M.ELEMENTO[p.id])) ? '<p class="nota">Numero tratteggiato: forma provvisoria, manca la traccia ufficiale.</p>' : ''}
      ${v.passi.some(p => p.collegamento) ? '<p class="nota">+ passo di collegamento, non conta nella lunghezza</p>' : ''}
      ${v.ripetibilita === 'ciclo' ? '<p class="nota">↻ Riparti dal numero 01.</p>' : ''}
      ${v.ripetibilita === 'opposto' && !modifica ? `<p class="scheda">Seconda passata, speculare</p>${lista(M.secondaPassata(v), false)}` : ''}
      <div class="azioni">${modifica ? testo('modifica', 'Fine', '', true) : testo('modifica', 'Modifica') + testo('salva', memoria.salvate.includes(v) ? 'Rinomina' : 'Salva', v.id) + testo('genera', 'Nuova', '', true)}</div>`];
  },

  storico() {
    const carta = v => `<div class="carta"><button class="apri" data-a="apri" data-v="${v.id}"><strong>${esc(titoloDi(v))}</strong>
      <span class="impronta" aria-hidden="true">${v.passi.filter(p => !p.collegamento).map(p => { const s = M.ELEMENTO[p.id].ingresso; return `<i class="${s[0]} ${s[2]}"></i>`; }).join('')}</span>
      <small>${quanti(M.lunghezza(v))} · ${v.focus ? FOCUS[v.focus] : 'Nessun focus'}</small><small>${quando(v.creata)}</small></button>
      <button class="menu" data-a="menu" data-v="${v.id}" aria-label="Azioni per ${esc(titoloDi(v))}">⋯</button></div>`;
    return ['Storico', `Ultime ${MAX_STORICO} sequenze generate`, `
      ${memoriaAttiva ? '' : '<p class="errore">Il telefono non permette di salvare: alla chiusura le sequenze andranno perse.</p>'}
      ${memoria.storico.map(carta).join('') || '<p class="vuoto">Nessuna sequenza generata.</p>'}
      <h2>Salvate</h2>
      ${memoria.salvate.map(carta).join('') || '<p class="vuoto">Nessuna sequenza salvata.<br>Salva una sequenza per ritrovarla qui.</p>'}`];
  },

  impostazioni() {
    const i = memoria.impostazioni;
    return ['Impostazioni', 'Preferenze locali', `
      ${gruppo('Nomi degli elementi', [premi('lingua', 'it', 'Italiano', i.lingua === 'it'), premi('lingua', 'isu', 'Ufficiale ISU', i.lingua === 'isu')])}
      <p class="nota">Esempio: ${nomeFamiglia('bracket')}, ${nomeFamiglia('rocker')}, ${nomeFamiglia('loop')}</p>
      ${gruppo('Formato stati', [premi('formato', 'compatto', 'Compatto', i.formato === 'compatto'), premi('formato', 'esteso', 'Esteso', i.formato === 'esteso')])}
      <p class="nota">Esempio: ${stato('L-FO')}</p>
      ${G.has('6') ? gruppo('Tema', [premi('tema', 'chiaro', 'Chiaro', i.tema !== 'notte'), premi('tema', 'notte', 'Pista di notte', i.tema === 'notte')]) : ''}
      <h2>Storico</h2><p class="vuoto">Ultime ${MAX_STORICO} sequenze, salvate da sole su questo telefono. Quelle che salvi con un nome restano finché non le elimini.</p>
      <h2>Come si leggono le sigle</h2><dl class="sigle">
      <dt><span class="stato L F">L</span> <span class="stato R F">R</span></dt><dd>piede sinistro, piede destro</dd>
      <dt><span class="stato L F">F</span> <span class="stato L B">B</span></dt><dd>avanti (pieno), indietro (contorno)</dd>
      <dt><b>O</b> · <b>I</b></dt><dd>filo esterno, filo interno</dd></dl>`];
  },
};

const vistaAttuale = () => VISTE[location.hash.slice(1)] ? location.hash.slice(1) : 'genera';
function disegna() {
  const quale = vistaAttuale(), [titolo, sotto, corpo] = VISTE[quale]();
  $('#titolo').textContent = titolo;
  $('#sottotitolo').textContent = sotto;
  // Dopo il ridisegno il fuoco torna sullo stesso controllo.
  const f = document.activeElement?.dataset?.a ? { ...document.activeElement.dataset } : null;
  document.body.dataset.vista = quale;
  document.documentElement.dataset.tema = G.has('6') ? memoria.impostazioni.tema : 'chiaro';
  vista.innerHTML = corpo;
  if (quale === 'risultato') {
    appenaGenerata = false;
    const svg = vista.querySelector('.disegno');
    if (G.has('3') && svg && !modifica && !giaViste.has(svg.dataset.passi)) {
      giaViste.add(svg.dataset.passi);
      requestAnimationFrame(() => svg.isConnected && pattina(svg)); // dopo lo scorrimento in cima
    }
  }
  if (f && !foglio.open) vista.querySelector(`[data-a="${f.a}"][data-v="${f.v ?? ''}"]`)?.focus({ preventScroll: true });
  for (const a of document.querySelectorAll('nav a'))
    a.hash === '#' + (quale === 'risultato' ? 'genera' : quale) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
}
function vai(dove) {
  if (vistaAttuale() === dove) { disegna(); scrollTo(0, 0); } else location.hash = dove;
}
addEventListener('hashchange', () => {
  chiudi(); modifica = false; errore = null;
  disegna(); scrollTo(0, 0); $('#titolo').focus({ preventScroll: true });
});

// ---- Fogli ----------------------------------------------------------------------------

const foglioPartenza = () => `<h2 id="foglio-titolo">Elemento di partenza</h2><div class="elenco">
  ${riga('partenza', '', 'Qualsiasi elemento', '', '', !memoria.opzioni.partenza)}
  ${M.FAMIGLIE.map(f => riga('partenza', f.id, f[lingua()], '', '', memoria.opzioni.partenza === f.id)).join('')}</div>`;

const foglioAvanzate = () => {
  const o = memoria.opzioni;
  const varianti = f => gruppo(`Varianti di ${nomeFamiglia(f)}`, M.FAMIGLIA[f].varianti.map(v => premi('variante', `${f}:${v.id}`, v[lingua()], o.varianti[f].includes(v.id))));
  return `<h2 id="foglio-titolo">Opzioni avanzate</h2>
    ${gruppo('Stile', [premi('stile', 'libera', 'Libero', o.stile === 'libera'), premi('stile', 'step', 'Step sequence', o.stile === 'step')])}
    ${o.stile === 'step' ? '<p class="nota">Più turni difficili, piedi e sensi di rotazione equilibrati. Per allenamento: non è una step sequence conforme ISU.</p>' : ''}
    ${gruppo('Passi di collegamento', [premi('collegamenti', '', 'No', !o.collegamenti), premi('collegamenti', '1', 'Fino a 2 tra elementi', o.collegamenti)])}
    ${varianti('mohawk')}${varianti('choctaw')}
    <fieldset><legend>Elementi ammessi (tocca per escludere)</legend><div class="scelte">
    ${M.FAMIGLIE.map(f => premi('escludi', f.id, f[lingua()], !o.escluse.includes(f.id))).join('')}</div></fieldset>
    <div class="azioni">${testo('chiudi', 'Fatto', '', true)}</div>`;
};

const foglioDettaglio = (id, posizione) => () => {
  const e = M.ELEMENTO[id];
  return `<div class="testata"><h2 id="foglio-titolo">${nome(e)}</h2><span class="livello" aria-label="Livello ${e.livello}">${e.livello}</span></div>
    ${stati(e)}<h3>In parole semplici</h3>${M.spiega(e).map(t => `<div>${t}</div>`).join('')}
    <p class="riferimento"><small>Riferimento</small>Definizione ISU · voce ${M.FAMIGLIA[e.famiglia].isu}</p>
    <div class="azioni">${posizione === undefined ? '' : testo('sostituisci', 'Sostituisci', posizione)}${testo('chiudi', 'Chiudi')}</div>`;
};

const conseguenza = a => [a.rimossi > 0 ? `toglie ${a.rimossi === 1 ? 'l’elemento successivo' : `i ${a.rimossi} elementi successivi`}` : a.tronca && 'toglie il passo successivo',
  a.perdeRipetibilita && 'la sequenza non è più ripetibile'].filter(Boolean).join(', ');

const foglioSostituisci = i => () => {
  const v = trova(memoria.corrente), alt = M.alternative(v, i), attuale = M.ELEMENTO[v.passi[i].id];
  const voce = a => { const e = M.ELEMENTO[a.id]; return riga('scegli', `${i}:${a.id}`, `${nome(e)}<br>${stati(e)}`, conseguenza(a)); };
  const pulite = alt.filter(a => !conseguenza(a)), altre = alt.filter(conseguenza);
  return `<h2 id="foglio-titolo">Sostituisci ${nome(attuale)}</h2>${stati(attuale)}
    <h3>Compatibili</h3><div class="elenco">${pulite.map(voce).join('') || '<p class="vuoto">Nessuna alternativa lascia intatto il resto.</p>'}</div>
    ${altre.length ? `<h3>Cambiano il resto (chiede conferma)</h3><div class="elenco">${altre.map(voce).join('')}</div>` : ''}
    <div class="azioni">${testo('chiudi', 'Annulla')}</div>`;
};

const foglioConferma = (i, a) => () => `<h2 id="foglio-titolo">Confermi la sostituzione?</h2>
  <p>${nome(M.ELEMENTO[a.id])}: ${conseguenza(a)}.</p>
  <div class="azioni">${testo('sostituisci', 'Indietro', i)}${testo('conferma', 'Conferma', `${i}:${a.id}`, true)}</div>`;

const foglioNome = (v, titolo) => () => `<h2 id="foglio-titolo">${titolo}</h2>
  <form data-v="${v.id}"><label for="nome">Nome</label><input type="text" id="nome" maxlength="60" autocomplete="off" value="${esc(titoloDi(v))}">
  <div class="azioni"><button type="button" class="testo" data-a="chiudi">Annulla</button><button class="testo forte">Salva</button></div></form>`;

const foglioMenu = v => () => `<h2 id="foglio-titolo">${esc(titoloDi(v))}</h2><div class="elenco">
  ${riga('apri', v.id, 'Apri')}${riga('rinomina', v.id, 'Rinomina')}
  ${memoria.salvate.includes(v) ? '' : riga('salva', v.id, 'Salva con un nome')}${riga('chiediElimina', v.id, 'Elimina')}</div>
  <div class="azioni">${testo('chiudi', 'Chiudi')}</div>`;

const foglioElimina = v => () => `<h2 id="foglio-titolo">Eliminare “${esc(titoloDi(v))}”?</h2>
  <div class="azioni">${testo('chiudi', 'Annulla')}${testo('elimina', 'Elimina', v.id, true)}</div>`;

// ---- Azioni ------------------------------------------------------------------------------

const alterna = (lista, v) => lista.includes(v) ? lista.filter(x => x !== v) : [...lista, v];
const opzione = cambia => v => { cambia(memoria.opzioni, v); errore = null; conserva(); disegna(); if (foglio.open) ridisegnaFoglio(); };
const preferenza = campo => v => { memoria.impostazioni[campo] = v; conserva(); disegna(); };

function sostituisci(i, a) {
  Object.assign(trova(memoria.corrente), a.sequenza);
  conserva(); chiudi(); disegna();
}
const scelta = v => { const [i, id] = v.split(':'); return [+i, M.alternative(trova(memoria.corrente), +i).find(a => a.id === id)]; };

const AZIONI = {
  vai, chiudi,
  lunghezza: opzione((o, v) => { o.lunghezza = Math.min(M.LUNGHEZZA_MAX, Math.max(M.LUNGHEZZA_MIN, o.lunghezza + +v)); }),
  focus: opzione((o, v) => { o.focus = v || null; }),
  tag: opzione((o, v) => { o.tag = alterna(o.tag, v); }),
  livello: opzione((o, v) => { o.livelli = v ? alterna(o.livelli, v) : []; if (o.livelli.length === 3) o.livelli = []; }),
  ripeti: opzione((o, v) => { o.ripetibilita = v; }),
  stile: opzione((o, v) => { o.stile = v; }),
  collegamenti: opzione((o, v) => { o.collegamenti = !!v; }),
  escludi: opzione((o, v) => { o.escluse = alterna(o.escluse, v); }),
  variante: opzione((o, v) => { const [f, id] = v.split(':'); o.varianti = { ...o.varianti, [f]: alterna(o.varianti[f], id) }; }),
  scegliPartenza: () => apriFoglio(foglioPartenza),
  partenza: v => { chiudi(); opzione((o, x) => { o.partenza = x || null; })(v); },
  avanzate: () => apriFoglio(foglioAvanzate),
  lingua: preferenza('lingua'),
  formato: preferenza('formato'),
  sequenza: preferenza('sequenza'),
  tema: preferenza('tema'),
  rivedi: () => pattina(vista.querySelector('.disegno')),

  genera() {
    const o = memoria.opzioni, r = M.genera(o);
    if (!r.ok) {
      vai('genera');
      // Dopo l'eventuale cambio di vista, che azzera l'errore.
      setTimeout(() => { errore = r.errore; disegna(); $('.errore').scrollIntoView({ block: 'center' }); });
      return;
    }
    const v = { id: nuovoId(), creata: Date.now(), nome: '', tag: o.tag, focus: o.focus, stile: o.stile, ...r.sequenza };
    memoria.storico = [v, ...memoria.storico].slice(0, MAX_STORICO);
    memoria.corrente = v.id;
    modifica = false;
    conserva();
    appenaGenerata = true; // fa entrare i passi uno alla volta, solo questa volta
    vai('risultato');
  },

  passo: i => modifica ? apriFoglio(foglioSostituisci(+i)) : apriFoglio(foglioDettaglio(trova(memoria.corrente).passi[i].id, +i)),
  dettaglio: id => apriFoglio(foglioDettaglio(id)),
  modifica() { modifica = !modifica; disegna(); },
  sostituisci: i => apriFoglio(foglioSostituisci(+i)),
  scegli(v) { const [i, a] = scelta(v); conseguenza(a) ? apriFoglio(foglioConferma(i, a)) : sostituisci(i, a); },
  conferma: v => sostituisci(...scelta(v)),

  apri(id) { memoria.corrente = id; modifica = false; conserva(); chiudi(); vai('risultato'); },
  menu: id => apriFoglio(foglioMenu(trova(id))),
  salva: id => apriFoglio(foglioNome(trova(id), memoria.salvate.includes(trova(id)) ? 'Rinomina' : 'Salva sequenza')),
  rinomina: id => { daRinominare = id; apriFoglio(foglioNome(trova(id), 'Rinomina')); },
  chiediElimina: id => apriFoglio(foglioElimina(trova(id))),
  elimina(id) {
    memoria.storico = memoria.storico.filter(v => v.id !== id);
    memoria.salvate = memoria.salvate.filter(v => v.id !== id);
    conserva(); chiudi(); disegna();
  },
};

let daRinominare = null; // impostato da "Rinomina": cambia il nome senza salvare una copia
foglio.addEventListener('close', () => { daRinominare = null; });

document.addEventListener('click', e => {
  ferma();
  const b = e.target.closest('[data-a]');
  if (b) AZIONI[b.dataset.a](b.dataset.v ?? '');
});
foglio.addEventListener('submit', e => {
  e.preventDefault();
  const v = trova(e.target.dataset.v), n = $('#nome').value.trim();
  if (!n) return $('#nome').focus();
  if (daRinominare || memoria.salvate.includes(v)) v.nome = n;
  else {
    const copia = { ...structuredClone(v), id: nuovoId(), nome: n };
    memoria.salvate.unshift(copia);
    if (memoria.corrente === v.id) memoria.corrente = copia.id;
    navigator.storage?.persist?.().catch(() => {}); // chiede al telefono di non cancellare i dati
  }
  conserva(); chiudi(); disegna();
});

disegna();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
