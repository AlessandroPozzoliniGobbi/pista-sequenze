// Interfaccia. Tutte le regole di pattinaggio stanno in motore/.
import * as M from './motore/index.js';
import { completa, disegnaTutto, disegnaPasso, inquadra, primoPiano, rimostra } from './animazione.js';
import { locandina } from './immagine.js';
import { copertina, semplice, simbolo } from './grafica.js';
import { parla as pronuncia, preparaVoce, zitta } from './voce.js';

const $ = s => document.querySelector(s);
const vista = $('#vista'), foglio = $('#foglio'), pista = $('#pista');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);

// ---- Memoria locale ----------------------------------------------------------

const CHIAVE = 'pista-sequenze-v1';
const MAX_STORICO = 10;
const memoria = {
  opzioni: structuredClone(M.OPZIONI_BASE),
  impostazioni: { lingua: 'it', formato: 'compatto', sequenza: 'passi', tema: 'chiaro', grafica: 'completa', voce: true, debole: null, introduzione: 0 }, // sequenza: 'passi' | 'disegno'; tema: 'chiaro' | 'notte'
  storico: [], salvate: [], corrente: null, // corrente: id della sequenza aperta
  preset: null, // ultimo preset usato: "Nuova" ne genera un'altra uguale
};
const INTRODUZIONE = 1; // da aumentare per mostrare di nuovo la guida iniziale a tutti
try {
  const letta = JSON.parse(localStorage.getItem(CHIAVE));
  if (letta) {
    memoria.preset = letta.preset ?? null;
    const valida = v => M.verifica(v).length === 0;
    Object.assign(memoria.opzioni, letta.opzioni);
    Object.assign(memoria.impostazioni, letta.impostazioni);
    memoria.storico = letta.storico.filter(valida);
    memoria.salvate = letta.salvate.filter(valida);
    memoria.corrente = letta.corrente;
  }
} catch { /* memoria assente o illeggibile: si parte da zero */ }

document.documentElement.dataset.grafica = memoria.impostazioni.grafica;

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
const LIVELLI = { F: 'facile', M: 'media', D: 'difficile' };
const ESITI = { facile: 'Facile', giusta: 'Giusta', difficile: 'Difficile' };
// Preset: scelte pronte che non toccano le opzioni del generatore.
const PRESET = {
  riscaldamento: { nome: 'Riscaldamento', sotto: '6 elementi facili e fluidi', opzioni: { lunghezza: 6, livelli: ['F'], tag: ['fluidita'] } },
  tre: { nome: 'Solo tre', sotto: '6 tre di fila', opzioni: { lunghezza: 6, escluse: M.FAMIGLIE.map(f => f.id).filter(f => f !== 'three') } },
  debole: { nome: 'Piede debole', sotto: 'Scegli il tuo piede', opzioni: { lunghezza: 8 } }, // il focus viene dalle impostazioni
  sfida: { nome: 'Sfida', sotto: '12 elementi, media e difficile', opzioni: { lunghezza: 12, livelli: ['M', 'D'], tag: ['varieta'] } },
};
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
const titoloDi = v => v.nome || PRESET[v.preset]?.nome || (v.stile === 'step' ? 'Step sequence libera' : v.tag.map(t => TAG[t]).join(' + ') || 'Allenamento libero');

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
let telaio = 0;
const penna = document.createElement('canvas').getContext('2d');
/**
 * Mette ogni nome accanto al suo numero, dal lato dove copre meno linea e meno scritte. Lavora in pixel (unità / u).
 * Restituisce le etichette e i margini orizzontali che occupano.
 */
function collocaNomi(t, passi, u) {
  penna.font = '600 12px Figtree, system-ui, sans-serif';
  const px = p => [p[0] / u, -p[1] / u], fuori = (x, d) => { const [a, b] = px(x.punto); return [a + x.fuori[0] * d, b - x.fuori[1] * d]; };
  const linea = t.tratti.flatMap(x => x.punti.filter((_, i) => i % 3 === 0).map(px));
  const occupati = [...t.fili.map(f => { const [x, y] = fuori(f, 28); return [x - 17, y - 8, x + 17, y + 8]; }), ...t.elementi.map(e => { const [x, y] = fuori(e, 28); return [x - 12, y - 12, x + 12, y + 12]; })];
  let da = Math.min(...linea.map(p => p[0])) - 46, a = Math.max(...linea.map(p => p[0])) + 46;
  const nomi = t.elementi.map((e, i) => {
    if (passi[i].collegamento) return null;
    const parole = nome(M.ELEMENTO[passi[i].id]).split(' '), righe = parole.length < 2 ? parole : [parole[0], parole.slice(1).join(' ')];
    const l = Math.max(...righe.map(r => penna.measureText(r).width)), h = righe.length * 14, [x, y] = fuori(e, 28);
    const scelte = [['start', 15, 0], ['end', -15, 0], ['middle', 0, 15 + h / 2], ['middle', 0, -15 - h / 2],
      ['start', 13, 11], ['start', 13, -11], ['end', -13, 11], ['end', -13, -11]].map(([lato, dx, dy]) => {
      const x0 = x + dx - (lato === 'start' ? 0 : lato === 'end' ? l : l / 2), q = [x0, y + dy - h / 2, x0 + l, y + dy + h / 2];
      const sopra = o => Math.max(0, Math.min(q[2], o[2]) - Math.max(q[0], o[0])) * Math.max(0, Math.min(q[3], o[3]) - Math.max(q[1], o[1]));
      const costo = 25 * linea.filter(p => p[0] > q[0] - 5 && p[0] < q[2] + 5 && p[1] > q[1] - 4 && p[1] < q[3] + 4).length
        + occupati.reduce((s, o) => s + 2 * sopra(o), 0) + .8 * (Math.max(0, da - q[0]) + Math.max(0, q[2] - a)) + (dy ? 6 : 0);
      return { lato, dx, dy, righe, q, costo };
    });
    const m = scelte.reduce((p, c) => c.costo < p.costo ? c : p);
    occupati.push(m.q); da = Math.min(da, m.q[0] - 4); a = Math.max(a, m.q[2] + 4);
    return m;
  });
  return { nomi, da, a };
}

function tela(passi, azione, conNomi = true) {
  const t = M.traccia(passi), punti = t.tratti.flatMap(x => x.punti);
  const xs = punti.map(p => p[0]), ys = punti.map(p => p[1]);
  let u = Math.max(1, (Math.max(...xs) - Math.min(...xs)) / 236), nomi = []; // u: unità del disegno per ogni pixel sullo schermo
  const margine = 46 * u;
  let x0 = Math.min(...xs) - margine, x1 = Math.max(...xs) + margine;
  if (conNomi) for (let giro = 0; giro < 5; giro++) {
    const c = collocaNomi(t, passi, u);
    nomi = c.nomi; x0 = c.da * u; x1 = c.a * u;
    if (c.a - c.da <= 350) break;
    u *= 1 + (c.a - c.da - 346) / 250;
  }
  const y0 = Math.min(...ys) - 46 * u, largo = x1 - x0, alto = Math.max(...ys) + 46 * u - y0;
  const P = ([x, y]) => `${(x - x0).toFixed(1)} ${(alto - y + y0).toFixed(1)}`;
  const colloca = (p, resto = '') => `transform="translate(${P(p)}) scale(${u.toFixed(3)})${resto}"`;
  const accanto = (x, px) => [x.punto[0] + x.fuori[0] * px * u, x.punto[1] + x.fuori[1] * px * u];
  // La linea si assottiglia dove la lama prende e lascia il ghiaccio.
  const indietro = [];
  const lama = ({ piede, punti, direzione, giri }) => {
    const quanto = 40 * u, passo = 8, strati = [];
    const lungo = [0];
    punti.forEach((p, i) => { if (i) lungo.push(lungo[i - 1] + Math.hypot(p[0] - punti[i - 1][0], p[1] - punti[i - 1][1])); });
    const totale = lungo.at(-1), punta = Math.min(quanto, totale / 2);
    let da = 0;
    const pezzo = (fino, spesso) => {
      let a = lungo.findIndex(x => x >= fino - 1e-6); if (a < 0) a = punti.length - 1;
      while (a > da) {
        const fino = Math.min(a, giri.find(g => g > da) ?? a);
        strati.push(`<path class="${piede}" stroke-width="${(spesso * u).toFixed(2)}" d="M${punti.slice(da, fino + 1).map(P).join('L')}"/>`);
        da = fino;
      }
    };
    const largo = k => .9 + 2.9 * Math.sin(Math.PI / 2 * k);
    for (let k = 1; k <= passo; k++) pezzo(punta * k / passo, largo((k - .5) / passo));
    pezzo(totale - punta, 3.8);
    for (let k = passo; k > 0; k--) pezzo(totale - punta * (k - 1) / passo, largo((k - .5) / passo));
    // Tratti all'indietro: tratteggiati ritagliando la linea, senza toccare le punte sottili a inizio e fine lama.
    const capi = [0, ...giri, punti.length - 1];
    capi.slice(1).forEach((fine, k) => {
      if ((direzione === 'B') === (k % 2 === 1)) return;
      const inizio = capi[k], da = lungo[inizio] + (k ? 5 : 20) * u, a = lungo[fine] - (k < giri.length ? 5 : 20) * u;
      const q = punti.filter((_, i) => lungo[i] >= da && lungo[i] <= a);
      if (q.length > 1) indietro.push(`<path d="M${q.map(P).join('L')}"/>`);
    });
    return strati.join('');
  };
  const linee = t.tratti.map(lama).join(''), id = `ritaglio${telaio++}`, riquadro = `x="0" y="0" width="${largo.toFixed(1)}" height="${alto.toFixed(1)}"`;
  const ritaglio = `<mask id="${id}" maskUnits="userSpaceOnUse" ${riquadro}><rect ${riquadro} fill="#fff"/><g class="ritaglio" style="stroke-width:${8 * u};stroke-dasharray:${5 * u} ${9 * u}">${indietro.join('')}</g></mask>`;
  let n = 0;
  return `<svg class="disegno" data-passi="${passi.map(p => p.id)}" viewBox="0 0 ${largo.toFixed(1)} ${alto.toFixed(1)}" style="width:${(largo / u).toFixed()}px" role="img" aria-label="Traccia della sequenza, partenza in basso">
    ${ritaglio}${!semplice() ? `<use class="solco-luce" href="#linea${telaio}" transform="translate(${1.3 * u} ${1.7 * u})"/><use class="solco-ombra" href="#linea${telaio}" transform="translate(${-.9 * u} ${-1.1 * u})"/>` : ''}<g class="linea" id="linea${telaio}" mask="url(#${id})">${linee}</g>
    <circle class="partenza ${M.ELEMENTO[passi[0].id].ingresso[0]}" r="5" ${colloca(t.tratti[0].punti[0])}/>
    ${t.fili.map(f => `<path class="freccia ${f.stato[0]}" d="M-6-5L6 0L-6 5Z" ${colloca(f.punto, ` rotate(${(-f.angolo * 180 / Math.PI).toFixed(1)})`)}/><text class="${f.stato[0]}" ${colloca(accanto(f, 28))} dy=".35em">${f.stato}</text>`).join('')}
    ${t.elementi.map((e, i) => {
      const el = M.ELEMENTO[passi[i].id], c = passi[i].collegamento;
      return `<g class="posto ${el.ingresso[0]} ${M.provvisoria(el) ? 'provvisoria' : ''}" ${colloca(accanto(e, 28))} data-a="${azione ? 'passo' : 'dettaglio'}" data-v="${azione ? i : el.id}" data-i="${i}">
        <circle class="tocco" r="21"/><circle r="${c ? 8 : 11}"/><text class="cifra" dy=".35em">${c ? '+' : ++n}</text>${nomi[i] ? nomi[i].righe.map((t, k, l) => `<text class="nome" x="${nomi[i].dx}" y="${nomi[i].dy + (k - (l.length - 1) / 2) * 14}" dy=".35em" style="text-anchor:${nomi[i].lato}">${t}</text>`).join('') : ''}</g>`;
    }).join('')}</svg>`;
}
const disegno = (passi, azione) => `<div class="traccia">${modifica ? '' : `<div class="comandi">${testo('rivedi', 'Rivedi')}${testo('guida', 'Passo per passo')}</div>`}${tela(passi, azione)}</div>`;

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

const TASTI = {
  altro: 'M5 12h.01M12 12h.01M19 12h.01', modifica: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', specchia: 'M12 3v18M9 7L4 17h5zM15 7l5 10h-5z', salva: 'M6 4h12v16l-6-4.500L6 20z',
  condividi: 'M12 15V4M8 7.500L12 3.500l4 4M5 12v8h14v-8', genera: 'M12 5v14M5 12h14', pista: 'M8 5l11 7-11 7z',
};
const tasto = (a, t, v = '', forte = '') => `<button class="${forte}" data-a="${a}" data-v="${v}"><svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="${TASTI[a]}"/></svg>${t}</button>`;
const fissi = () => modifica ? `<div class="lancio"><button class="principale" data-a="modifica">Fine</button></div>`
  : `<div class="fissi">${tasto('altro', 'Altro')}${tasto('genera', 'Nuova')}${tasto('pista', 'Vai in pista', '', 'forte')}</div>`;

// Che cosa si sta per generare, in una frase.
function riepilogo(o) {
  const livelli = o.livelli.length ? `difficoltà ${['F', 'M', 'D'].filter(l => o.livelli.includes(l)).map(l => LIVELLI[l]).join(' e ')}` : 'ogni difficoltà';
  return [quanti(o.lunghezza), livelli, o.focus && `focus ${FOCUS[o.focus].toLowerCase()}`, o.partenza && `si parte da ${nomeFamiglia(o.partenza)}`,
    ...o.tag.map(t => TAG[t].toLowerCase()), o.ripetibilita !== 'nessuna' && RIPETI[o.ripetibilita].toLowerCase()].filter(Boolean).join(', ');
}

// ---- Storico: filtri e preferite ----
const filtro = { livello: '', piede: '' };
const difficolta = v => 'FMD'[Math.max(...v.passi.map(p => 'FMD'.indexOf(M.ELEMENTO[p.id].livello)))];
const piedeDi = v => { // il piede scelto come focus, altrimenti quello che lavora di più
  const n = v.passi.filter(p => M.ELEMENTO[p.id].ingresso[0] === 'L').length * 2 - v.passi.length;
  return v.focus ?? (n > 0 ? 'L' : n < 0 ? 'R' : '');
};
const passa = v => (!filtro.livello || difficolta(v) === filtro.livello) && (!filtro.piede || piedeDi(v) === filtro.piede);

const VISTE = {
  genera() {
    const o = memoria.opzioni, avanzate = [];
    if (o.stile === 'step') avanzate.push('step sequence');
    if (o.escluse.length) avanzate.push(`${o.escluse.length} esclus${o.escluse.length === 1 ? 'a' : 'e'}`);
    if (o.collegamenti) avanzate.push('collegamenti attivi');
    return ['Generatore', 'Crea una sequenza per l’allenamento', `
      <div class="preset">${Object.entries(PRESET).map(([id, p]) => `<button data-a="preset" data-v="${id}"><strong>${p.nome}</strong><small>${id === 'debole' && memoria.impostazioni.debole ? `8 elementi, focus ${FOCUS[memoria.impostazioni.debole].toLowerCase()}` : p.sotto}</small></button>`).join('')}</div>
      <p class="scheda">Oppure scegli tu</p>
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
      <div class="lancio"><p class="riepilogo-frase" aria-live="polite">${riepilogo(o)}</p><button class="principale" data-a="generaMia">Genera sequenza</button></div>`];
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
        return `<li style="--i:${i};--entra:${colore(e.ingresso)};--esce:${colore(e.uscita)}"><button class="passo ${lungo} ${p.collegamento ? 'collegamento' : ''}" data-a="${azione ? 'passo' : 'dettaglio'}" data-v="${azione ? i : p.id}" data-i="${i}">
          <span class="numero">${p.collegamento ? '+' : ++n}</span>${simbolo(e.famiglia)}<strong>${nome(e)}</strong>${stati(e)}</button></li>`;
      }).join('') + '</ol>';
    };
    const sotto = [quanti(M.lunghezza(v)), v.focus && 'focus: ' + FOCUS[v.focus].toLowerCase(), v.ripetibilita !== 'nessuna' && RIPETI[v.ripetibilita].toLowerCase()];
    return [v.nome || PRESET[v.preset]?.nome || 'Sequenza pronta', sotto.filter(Boolean).join(' · '), `
      ${gruppo('Vista', [premi('sequenza', 'passi', 'Passi', !disegnata), premi('sequenza', 'disegno', 'Disegno', disegnata)])}
      ${intestazione(modifica ? `Tocca ${disegnata ? 'il numero' : 'l’elemento'} da sostituire` : v.ripetibilita === 'opposto' ? 'Prima passata' : '')}
      ${lista(v.passi, true)}
      ${disegnata ? '<p class="nota">Partenza in basso, dal pallino. Linea piena: avanti. Tratteggiata: indietro. Tocca un numero per sapere che elemento è.</p>' : ''}
      ${disegnata && v.passi.some(p => M.provvisoria(M.ELEMENTO[p.id])) ? '<p class="nota">Numero tratteggiato: forma provvisoria, manca la traccia ufficiale.</p>' : ''}
      ${v.passi.some(p => p.collegamento) ? '<p class="nota">+ passo di collegamento, non conta nella lunghezza</p>' : ''}
      ${v.ripetibilita === 'ciclo' ? '<p class="nota">↻ Riparti dal numero 01.</p>' : ''}
      ${v.ripetibilita === 'opposto' && !modifica ? `<p class="scheda">Seconda passata, speculare</p>${lista(M.secondaPassata(v), false)}` : ''}
      ${fissi()}`];
  },

  storico() {
    const carta = v => `<div class="carta"><button class="apri" data-a="apri" data-v="${v.id}"><strong>${esc(titoloDi(v))}</strong>
      <span class="impronta" aria-hidden="true">${v.passi.filter(p => !p.collegamento).map(p => { const s = M.ELEMENTO[p.id].ingresso; return `<i class="${s[0]} ${s[2]}"></i>`; }).join('')}</span>
      <small>${quanti(M.lunghezza(v))} · ${LIVELLI[difficolta(v)]}${v.focus ? ` · focus ${FOCUS[v.focus].toLowerCase()}` : ''}</small><small>${v.prove?.length ? `<b>Provata${v.prove.length > 1 ? ` ${v.prove.length} volte` : ''}, ${ESITI[v.prove.at(-1).esito].toLowerCase()}</b> · ${quando(v.prove.at(-1).quando)}` : quando(v.creata)}</small></button>
      <button class="stella" data-a="preferita" data-v="${v.id}" aria-pressed="${!!v.preferita}" aria-label="Preferita: ${esc(titoloDi(v))}"><svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.050 5.900L12 16.850 6.750 19.700l1.050-5.900L3.500 9.700l5.900-.8z"/></svg></button>
      <button class="menu" data-a="menu" data-v="${v.id}" aria-label="Azioni per ${esc(titoloDi(v))}">⋯</button></div>`;
    const tutte = [...memoria.storico, ...memoria.salvate];
    const elenco = (titolo, lista, vuoto) => { // una sezione svuotata dai filtri sparisce
      const viste = lista.filter(passa);
      return viste.length ? `<h2>${titolo}</h2>${viste.map(carta).join('')}` : vuoto && !lista.length ? `<h2>${titolo}</h2><p class="vuoto">${vuoto}</p>` : '';
    };
    return ['Storico', `Preferite, salvate e ultime ${MAX_STORICO} generate`, `
      ${memoriaAttiva ? '' : '<p class="errore">Il telefono non permette di salvare: alla chiusura le sequenze andranno perse.</p>'}
      ${tutte.length > 3 ? `<div class="filtri">${gruppo('Difficoltà', [['', 'Tutte'], ['F', 'Facile'], ['M', 'Media'], ['D', 'Difficile']].map(([v, t]) => premi('filtraLivello', v, t, filtro.livello === v)))}
      ${gruppo('Piede', [['', 'Tutti'], ['L', 'Sinistro'], ['R', 'Destro']].map(([v, t]) => premi('filtraPiede', v, t, filtro.piede === v)))}</div>` : ''}
      ${tutte.length && !tutte.some(passa) ? `<p class="vuoto">Nessuna sequenza con questi filtri.</p><div class="azioni">${testo('togliFiltri', 'Togli i filtri')}</div>` : `
      ${elenco('Preferite', tutte.filter(v => v.preferita))}
      ${elenco('Generate', memoria.storico.filter(v => !v.preferita), 'Nessuna sequenza generata.')}
      ${elenco('Salvate', memoria.salvate.filter(v => !v.preferita), 'Nessuna sequenza salvata.<br>Salva una sequenza per ritrovarla qui.')}`}`];
  },

  impostazioni() {
    const i = memoria.impostazioni;
    return ['Impostazioni', 'Preferenze locali', `
      ${riga('benvenuto', '', 'Vedi tutorial', 'Sigle, disegno e modalità pista in tre schermate', '›')}
      ${gruppo('Nomi degli elementi', [premi('lingua', 'it', 'Italiano', i.lingua === 'it'), premi('lingua', 'isu', 'Ufficiale ISU', i.lingua === 'isu')])}
      <p class="nota">Esempio: ${nomeFamiglia('bracket')}, ${nomeFamiglia('rocker')}, ${nomeFamiglia('loop')}</p>
      ${gruppo('Formato stati', [premi('formato', 'compatto', 'Compatto', i.formato === 'compatto'), premi('formato', 'esteso', 'Esteso', i.formato === 'esteso')])}
      <p class="nota">Esempio: ${stato('L-FO')}</p>
      ${gruppo('Tema', [premi('tema', 'chiaro', 'Chiaro', i.tema !== 'notte'), premi('tema', 'notte', 'Pista di notte', i.tema === 'notte')])}
      ${gruppo('Grafica', [premi('grafica', 'completa', 'Completa', i.grafica !== 'semplice'), premi('grafica', 'semplice', 'Semplice', i.grafica === 'semplice')])}<p class="nota">Semplice toglie effetti e animazioni automatiche: consuma meno batteria ed è più scorrevole sui telefoni lenti.</p>
      ${gruppo('Piede debole', [premi('debole', 'L', 'Sinistro', i.debole === 'L'), premi('debole', 'R', 'Destro', i.debole === 'R')])}
      <p class="nota">Lo usa il preset “Piede debole”.</p>
      <h2>Storico</h2><p class="vuoto">Ultime ${MAX_STORICO} sequenze, salvate da sole su questo telefono. Le preferite e quelle che salvi con un nome restano finché non le elimini.</p>
      <h2>Come si leggono le sigle</h2><dl class="sigle">
      <dt><span class="stato L F">L</span> <span class="stato R F">R</span></dt><dd>piede sinistro, piede destro</dd>
      <dt><span class="stato L F">F</span> <span class="stato L B">B</span></dt><dd>avanti (pieno), indietro (contorno)</dd>
      <dt><b>O</b> · <b>I</b></dt><dd>filo esterno, filo interno</dd></dl>`];
  },
};

// ---- Passo per passo ------------------------------------------------------------------

const giaViste = new Set(); // la traccia si disegna da sola solo la prima volta
const pannello = $('#guida');
let guida = null; // { svg, i }

const parla = e => { if (memoria.impostazioni.voce) pronuncia(e, senzaVoce); };
let avvisato = false; // se la voce manca lo si dice una volta sola, non a ogni passo
function senzaVoce(motivo) {
  if (avvisato) return;
  avvisato = true;
  const p = document.createElement('div');
  p.className = 'muta'; p.setAttribute('role', 'status');
  p.innerHTML = `<span>${motivo}</span><button data-a="haCapito">Va bene</button>`;
  (pista.open ? pista : document.body).append(p); // in pista il resto della pagina è coperto
}
const tastoVoce = () => `<button class="voce" data-a="voce" aria-pressed="${memoria.impostazioni.voce}" aria-label="Voce"><svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500z"/>${memoria.impostazioni.voce ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg></button>`;

function mostraPasso(svg, i) {
  if (guida && guida.svg !== svg) rimostra(guida.svg);
  guida = { svg, i };
  const ids = svg.dataset.passi.split(','), e = M.ELEMENTO[ids[i]];
  const numeri = [...svg.querySelectorAll('.cifra')].map(t => t.textContent), posto = numeri[i];
  const seguente = [...vista.querySelectorAll('.disegno')].at(1);
  const ultimo = i === ids.length - 1, altra = ultimo && seguente && seguente !== svg;
  const [piede, , ...resto] = M.spiega(e); // direzione e filo si leggono già nelle sigle
  pannello.innerHTML = `<div class="testata"><h2>${simbolo(e.famiglia)}${nome(e)}</h2>${tastoVoce()}<button class="chiudi" data-a="fineGuida" aria-label="Chiudi">✕</button></div>
    <div class="riepilogo">${stati(e)}<span>${posto === '+' ? 'Collegamento' : `Elemento ${posto} di ${numeri.filter(n => n !== '+').length}`}</span></div>
    <p>${[piede, ...resto].join(' ')}</p>
    <div class="azioni"><button class="testo" data-a="vaiPasso" data-v="${i - 1}" ${i ? '' : 'disabled'}>Indietro</button>${testo('vaiPasso', 'Ripeti', i)}
    ${altra ? testo('altraPassata', 'Altro piede', '', true) : ultimo ? testo('fineGuida', 'Fine', '', true) : testo('vaiPasso', 'Avanti', i + 1, true)}</div>`;
  pannello.hidden = false;
  document.body.classList.add('con-guida');
  disegnaPasso(svg, i, pannello.offsetHeight);
  vibra();
  parla(e);
}
function chiudiGuida() {
  if (!guida) return;
  if (guida.svg.isConnected) rimostra(guida.svg);
  guida = null; zitta();
  pannello.hidden = true;
  document.body.classList.remove('con-guida');
}

// I pulsanti del disegno si fermano sotto la barra in alto, quanto è alta davvero.
new ResizeObserver(([x]) => document.documentElement.style.setProperty('--barra', `${x.target.offsetHeight}px`)).observe($('.barra'));

const vistaAttuale = () => VISTE[location.hash.slice(1)] ? location.hash.slice(1) : 'genera';
function disegna() {
  completa(); chiudiGuida();
  const quale = vistaAttuale(), [titolo, sotto, corpo] = VISTE[quale]();
  $('#titolo').textContent = titolo;
  $('#sottotitolo').textContent = sotto;
  // Dopo il ridisegno il fuoco torna sullo stesso controllo.
  const f = document.activeElement?.dataset?.a ? { ...document.activeElement.dataset } : null;
  document.body.dataset.vista = quale;
  document.documentElement.dataset.tema = memoria.impostazioni.tema;
  vista.innerHTML = corpo;
  if (quale === 'risultato') {
    appenaGenerata = false;
    if (memoria.impostazioni.voce) preparaVoce();
    const svg = vista.querySelector('.disegno');
    if (svg && !modifica && !inPista && !semplice() && !giaViste.has(svg.dataset.passi)) {
      giaViste.add(svg.dataset.passi);
      requestAnimationFrame(() => svg.isConnected && disegnaTutto(svg)); // dopo lo scorrimento in cima
    }
  }
  if (f && !foglio.open) vista.querySelector(`[data-a="${f.a}"][data-v="${f.v ?? ''}"]`)?.focus({ preventScroll: true });
  for (const a of document.querySelectorAll('header a')) a.hidden = a.hash === '#' + quale;
  $('#indietro').hidden = quale === 'genera';
}
function vai(dove) {
  if (vistaAttuale() === dove) { disegna(); scrollTo(0, 0); } else location.hash = dove;
}
// Da dove si è arrivati, per il pulsante Indietro.
const origine = { storico: 'genera', risultato: 'genera', impostazioni: 'genera' };
let precedente = vistaAttuale();
addEventListener('hashchange', () => {
  const ora = vistaAttuale();
  if (ora === 'impostazioni') origine.impostazioni = precedente;
  if (ora === 'risultato' && precedente !== 'impostazioni') origine.risultato = precedente;
  precedente = ora;
  chiudi(); if (pista.open) pista.close();
  modifica = false; errore = null; togliAvviso();
  disegna(); scrollTo(0, 0);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !semplice()) vista.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 240, easing: 'ease-out' });
  $('#titolo').focus({ preventScroll: true });
});

// ---- Fogli ----------------------------------------------------------------------------

const foglioPartenza = () => `<h2 id="foglio-titolo">Elemento di partenza</h2><div class="elenco">
  ${riga('partenza', '', 'Qualsiasi elemento', '', '', !memoria.opzioni.partenza)}
  ${M.FAMIGLIE.map(f => riga('partenza', f.id, simbolo(f.id) + f[lingua()], '', '', memoria.opzioni.partenza === f.id)).join('')}</div>`;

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

const foglioDettaglio = (id, posizione, passi, i) => () => {
  const e = M.ELEMENTO[id];
  return `<div class="testata"><h2 id="foglio-titolo">${simbolo(e.famiglia)}${nome(e)}</h2><span class="livello" aria-label="Livello ${e.livello}">${e.livello}</span></div>
    ${stati(e)}${passi ? `<div class="zoom" data-i="${i}">${tela(passi, '', false)}</div>` : ''}<h3>In parole semplici</h3>${M.spiega(e).map(t => `<div>${t}</div>`).join('')}
    <p class="riferimento"><small>Riferimento</small>Definizione ISU · voce ${M.FAMIGLIA[e.famiglia].isu}</p>
    <div class="azioni">${posizione === undefined ? '' : testo('sostituisci', 'Sostituisci', posizione)}${testo('chiudi', 'Chiudi')}</div>`;
};

function apriDettaglio(passi, i, posizione) {
  apriFoglio(foglioDettaglio(passi[i].id, posizione, passi, i));
  primoPiano(foglio.querySelector('.zoom svg'), i);
}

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

const foglioAltro = v => () => `<h2 id="foglio-titolo">${esc(titoloDi(v))}</h2><div class="elenco">
  ${riga('modifica', '', 'Modifica', 'Sostituisci un elemento')}${riga('specchia', '', 'Specchio', 'La stessa sequenza con l’altro piede')}
  ${riga('salva', v.id, memoria.salvate.includes(v) ? 'Rinomina' : 'Salva con un nome')}${riga('condividi', '', 'Condividi', 'Il disegno come immagine')}</div>
  <div class="azioni">${testo('chiudi', 'Chiudi')}</div>`;

const foglioDebole = () => `<h2 id="foglio-titolo">Qual è il tuo piede debole?</h2><p>La sequenza lo farà lavorare di più. Puoi cambiarlo nelle Impostazioni.</p>
  <div class="azioni">${testo('scegliDebole', 'Sinistro', 'L')}${testo('scegliDebole', 'Destro', 'R')}</div>`;

// Guida al primo avvio: tre schermate.
const BENVENUTO = [
  () => `<h2 id="foglio-titolo">Come si leggono le sigle</h2>
    <p class="grande">${stato('L-FO')}</p>
    <dl class="sigle"><dt><span class="stato L F">L</span> <span class="stato R F">R</span></dt><dd>piede sinistro in blu, piede destro in rosso</dd>
    <dt><span class="stato L F">F</span> <span class="stato L B">B</span></dt><dd>avanti, pieno. Indietro, solo contorno</dd><dt><b>O</b> · <b>I</b></dt><dd>filo esterno, filo interno</dd></dl>
    <p>Quindi L-FO vuol dire: sinistro, avanti, esterno.</p>`,
  () => `<h2 id="foglio-titolo">Come si legge il disegno</h2><div class="zoom esempio">${tela([{ id: 'three-L-FO' }])}</div>
    <p>È la traccia che lasci sul ghiaccio. Parti dal pallino in basso e segui le frecce: linea piena quando vai avanti, tratteggiata quando vai indietro. Tocca un numero per vedere l’elemento da vicino.</p>`,
  () => `<h2 id="foglio-titolo">E in pista?</h2><p>Tocca “Vai in pista”: vedi un elemento alla volta, a tutto schermo e con lo schermo sempre acceso.</p>
    <p>Una voce dice nome e fili, così non devi guardare il telefono. Si spegne con l’altoparlante.</p><p>Per cominciare va bene un preset, per esempio “Riscaldamento”.</p>`,
];
const foglioBenvenuto = i => () => `<p class="scheda">${i + 1} di ${BENVENUTO.length}</p>${BENVENUTO[i]()}
  <div class="azioni">${i ? testo('benvenuto', 'Indietro', i - 1) : testo('chiudi', 'Salta')}${i < BENVENUTO.length - 1 ? testo('benvenuto', 'Avanti', i + 1, true) : testo('chiudi', 'Comincia', '', true)}</div>`;

const foglioMenu = v => () => `<h2 id="foglio-titolo">${esc(titoloDi(v))}</h2><div class="elenco">
  ${riga('apri', v.id, 'Apri')}${riga('rinomina', v.id, 'Rinomina')}
  ${memoria.salvate.includes(v) ? '' : riga('salva', v.id, 'Salva con un nome')}${riga('chiediElimina', v.id, 'Elimina')}</div>
  <div class="azioni">${testo('chiudi', 'Chiudi')}</div>`;

const foglioElimina = v => () => `<h2 id="foglio-titolo">Eliminare “${esc(titoloDi(v))}”?</h2>
  <div class="azioni">${testo('chiudi', 'Annulla')}${testo('elimina', 'Elimina', v.id, true)}</div>`;

// ---- Annulla: dopo una modifica, per qualche secondo ---------------------------------------

const avviso = $('#avviso');
const fotografa = () => structuredClone({ storico: memoria.storico, salvate: memoria.salvate, corrente: memoria.corrente });
let ripristina = null, scadenza;
function offriAnnulla(frase, prima) {
  ripristina = prima;
  avviso.innerHTML = `<span>${frase}</span><button data-a="annulla">Annulla</button>`;
  avviso.hidden = false;
  clearTimeout(scadenza); scadenza = setTimeout(togliAvviso, 7000);
}
function togliAvviso() { avviso.hidden = true; ripristina = null; clearTimeout(scadenza); }

// ---- Condividi -----------------------------------------------------------------------------

let pronta = null; // { file, indirizzo }: preparata prima, così la condivisione parte subito al tocco
const condivisibile = () => !!pronta && !!navigator.canShare?.({ files: [pronta.file] });
const foglioCondividi = () => `<h2 id="foglio-titolo">Condividi il disegno</h2>
  ${pronta ? `<img class="anteprima" src="${pronta.indirizzo}" alt="Anteprima dell’immagine">` : '<p class="nota" role="status">Preparo l’immagine…</p>'}
  <div class="azioni">${testo('chiudi', 'Annulla')}${!pronta ? '' : condivisibile() ? testo('invia', 'Condividi', '', true)
    : `<a class="testo forte" href="${pronta.indirizzo}" download="${pronta.file.name}">Scarica</a>`}</div>`;

async function condividi() {
  const v = trova(memoria.corrente);
  if (pronta) URL.revokeObjectURL(pronta.indirizzo);
  pronta = null;
  apriFoglio(foglioCondividi);
  const quadro = document.createElement('div');
  quadro.innerHTML = tela(v.passi);
  try {
    const blob = await locandina(quadro.firstElementChild, {
      titolo: titoloDi(v),
      sotto: `${quanti(M.lunghezza(v))} · partenza in basso`,
      nota: v.ripetibilita === 'opposto' ? 'Poi si ripete, speculare, con l’altro piede.' : v.ripetibilita === 'ciclo' ? 'Si ripete da capo: finisce come comincia.' : '',
    });
    const file = new File([blob], `${titoloDi(v).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'sequenza'}.png`, { type: 'image/png' });
    pronta = { file, indirizzo: URL.createObjectURL(blob) };
    if (foglio.open && contenutoFoglio === foglioCondividi) ridisegnaFoglio();
  } catch {
    if (foglio.open && contenutoFoglio === foglioCondividi) apriFoglio(() => `<h2 id="foglio-titolo">Immagine non riuscita</h2><p>Il telefono non è riuscito a creare l’immagine. Puoi fare uno screenshot del disegno.</p><div class="azioni">${testo('chiudi', 'Chiudi')}</div>`);
  }
}

// ---- Modalità pista: disegno a tutto schermo, schermo acceso, due pulsanti grandi --------------

let inPista = null; // { passi, i, seconda }; i = -1 mostra tutta la sequenza
let veglia = null;
async function tieniAcceso() {
  if (!inPista || veglia || document.visibilityState !== 'visible') return;
  try {
    const presa = await navigator.wakeLock.request('screen');
    if (!inPista) return void presa.release();
    veglia = presa;
    presa.addEventListener('release', () => { veglia = null; });
  } catch { /* non supportato o batteria scarica: lo schermo segue le regole del telefono */ }
}
document.addEventListener('visibilitychange', tieniAcceso); // il telefono la toglie quando si esce dall'app

function apriPista(seconda = false, i = -1) {
  const v = trova(memoria.corrente);
  inPista = { passi: seconda ? M.secondaPassata(v) : v.passi, i, seconda };
  pista.innerHTML = `<div class="cima"><div aria-live="polite"></div>${tastoVoce()}<button data-a="esciPista" aria-label="Esci dalla modalità pista">✕</button></div>
    <button class="campo" data-a="ripetiPista" aria-label="Ripeti l’elemento">${tela(inPista.passi)}</button><div class="base"></div>`;
  if (!pista.open) pista.showModal();
  tieniAcceso();
  passoPista(i);
}
const vibra = () => navigator.vibrate?.(15); // solo Android
function passoPista(i) {
  inPista.i = i;
  pista.classList.toggle('finita', i === inPista.passi.length);
  if (i === inPista.passi.length) return finePista();
  const v = trova(memoria.corrente), svg = pista.querySelector('.disegno'), { passi, seconda } = inPista;
  const e = i < 0 ? null : M.ELEMENTO[passi[i].id], ultimo = i === passi.length - 1;
  const totale = passi.filter(p => !p.collegamento).length, posto = passi.slice(0, i + 1).filter(p => !p.collegamento).length;
  pista.querySelector('.cima div').innerHTML = e
    ? `<h2>${nome(e)}</h2><p>${stati(e)}<span>${passi[i].collegamento ? 'collegamento' : `${posto} di ${totale}`}</span></p>`
    : `<h2>${seconda ? 'Altro piede' : esc(titoloDi(v))}</h2><p>${quanti(totale)}, si parte dal basso</p>`;
  const avanti = i < 0 ? ['passoPista', 'Inizia', 0] : !ultimo ? ['passoPista', 'Avanti', i + 1]
    : v.ripetibilita === 'opposto' && !seconda ? ['altraPista', 'Altro piede'] : ['passoPista', 'Fine', i + 1];
  pista.querySelector('.base').innerHTML = (i < 0 ? testo('specchia', 'Specchio') : testo('passoPista', 'Indietro', i - 1)) + testo(avanti[0], avanti[1], avanti[2] ?? '', true);
  if (i < 0) { rimostra(svg); inquadra(svg, null, 500); } else { disegnaPasso(svg, i); parla(e); vibra(); }
}
function finePista() {
  zitta(); completa();
  const svg = pista.querySelector('.disegno');
  rimostra(svg); inquadra(svg, null, 500);
  pista.querySelector('.cima div').innerHTML = '<h2>Com’è andata?</h2><p>La ritrovi nello storico</p>';
  pista.querySelector('.base').innerHTML = Object.entries(ESITI).map(([v, t]) => testo('esito', t, v)).join('') + testo('daCapo', 'Rifalla da capo', '', true);
}
pista.addEventListener('close', () => { inPista = null; zitta(); veglia?.release(); veglia = null; completa(); pista.innerHTML = ''; });

// ---- Azioni ------------------------------------------------------------------------------

const alterna = (lista, v) => lista.includes(v) ? lista.filter(x => x !== v) : [...lista, v];
const opzione = cambia => v => { cambia(memoria.opzioni, v); errore = null; conserva(); disegna(); if (foglio.open) ridisegnaFoglio(); };
const preferenza = campo => v => { memoria.impostazioni[campo] = v; conserva(); disegna(); };

function sostituisci(i, a) {
  const prima = fotografa();
  Object.assign(trova(memoria.corrente), a.sequenza);
  conserva(); chiudi(); disegna();
  offriAnnulla('Elemento sostituito', prima);
}
const scelta = v => { const [i, id] = v.split(':'); return [+i, M.alternative(trova(memoria.corrente), +i).find(a => a.id === id)]; };

const AZIONI = {
  haCapito(_, b) { b.parentNode.remove(); },
  annulla() { if (ripristina) Object.assign(memoria, ripristina); togliAvviso(); conserva(); disegna(); },
  altro: () => apriFoglio(foglioAltro(trova(memoria.corrente))),
  benvenuto: i => apriFoglio(foglioBenvenuto(+i)),
  debole: v => preferenza('debole')(v),
  scegliDebole(v) { memoria.impostazioni.debole = v; chiudi(); AZIONI.preset('debole'); },
  preset(id) {
    if (id === 'debole' && !memoria.impostazioni.debole) return apriFoglio(foglioDebole);
    memoria.preset = id; AZIONI.genera();
  },
  generaMia() { memoria.preset = null; AZIONI.genera(); },
  preferita(id) { const v = trova(id); v.preferita = !v.preferita; conserva(); disegna(); },
  filtraLivello(v) { filtro.livello = v; disegna(); },
  filtraPiede(v) { filtro.piede = v; disegna(); },
  togliFiltri() { filtro.livello = filtro.piede = ''; disegna(); },
  esito(v) {
    const s = trova(memoria.corrente), prima = fotografa();
    s.prove = [...(s.prove ?? []), { quando: Date.now(), esito: v }];
    conserva(); pista.close(); disegna();
    offriAnnulla(`Provata: ${ESITI[v].toLowerCase()}`, prima);
  },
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
  grafica: v => { memoria.impostazioni.grafica = v; conserva(); location.reload(); }, // la copertina si prepara all'avvio
  voce(_, b) {
    memoria.impostazioni.voce = !memoria.impostazioni.voce; conserva(); b.outerHTML = tastoVoce();
    avvisato = false;
    if (!memoria.impostazioni.voce) zitta();
    else if (inPista) { if (inPista.passi[inPista.i]) parla(M.ELEMENTO[inPista.passi[inPista.i].id]); }
    else if (guida) parla(M.ELEMENTO[guida.svg.dataset.passi.split(',')[guida.i]]);
  },
  pista: () => apriPista(),
  passoPista: i => passoPista(+i),
  ripetiPista: () => { if (inPista.i < inPista.passi.length) passoPista(Math.max(0, inPista.i)); },
  altraPista: () => apriPista(!inPista.seconda, 0),
  daCapo: () => apriPista(false, 0),
  esciPista: () => pista.close(),
  condividi,
  invia: () => navigator.share({ files: [pronta.file] }).then(chiudi, () => {}), // annullata: il foglio resta aperto
  // La stessa sequenza, con l'altro piede. Un secondo tocco la rimette com'era.
  specchia() {
    const v = trova(memoria.corrente), prima = fotografa();
    v.passi = M.secondaPassata(v);
    if (v.focus) v.focus = v.focus === 'L' ? 'R' : 'L';
    conserva(); chiudi(); disegna();
    if (inPista) return apriPista();
    scrollTo(0, 0); offriAnnulla('Ora parte l’altro piede', prima);
  },
  indietro: () => vai(origine[vistaAttuale()]),
  rivedi: (_, b) => { chiudiGuida(); disegnaTutto(b.closest('.traccia').querySelector('.disegno')); },
  guida: (_, b) => mostraPasso(b.closest('.traccia').querySelector('.disegno'), 0),
  vaiPasso: i => mostraPasso(guida.svg, +i),
  altraPassata: () => mostraPasso(vista.querySelectorAll('.disegno')[1], 0),
  fineGuida: chiudiGuida,

  genera() {
    const scelto = PRESET[memoria.preset];
    const o = scelto ? { ...M.OPZIONI_BASE, ...scelto.opzioni, ...(memoria.preset === 'debole' && { focus: memoria.impostazioni.debole }) } : memoria.opzioni, r = M.genera(o);
    if (!r.ok) {
      vai('genera');
      // Dopo l'eventuale cambio di vista, che azzera l'errore.
      setTimeout(() => { errore = r.errore; disegna(); $('.errore').scrollIntoView({ block: 'center' }); });
      return;
    }
    const v = { id: nuovoId(), creata: Date.now(), nome: '', preset: memoria.preset, tag: o.tag, focus: o.focus, stile: o.stile, ...r.sequenza };
    let posti = MAX_STORICO; // le preferite non scadono e non occupano posti
    memoria.storico = [v, ...memoria.storico].filter(x => x.preferita || posti-- > 0);
    memoria.corrente = v.id;
    modifica = false;
    conserva();
    appenaGenerata = true; // fa entrare i passi uno alla volta, solo questa volta
    vai('risultato');
  },

  passo: i => modifica ? apriFoglio(foglioSostituisci(+i)) : apriDettaglio(trova(memoria.corrente).passi, +i, +i),
  dettaglio: (_, b) => apriDettaglio(M.secondaPassata(trova(memoria.corrente)), +b.dataset.i),
  modifica() { modifica = !modifica; chiudi(); disegna(); },
  sostituisci: i => apriFoglio(foglioSostituisci(+i)),
  scegli(v) { const [i, a] = scelta(v); conseguenza(a) ? apriFoglio(foglioConferma(i, a)) : sostituisci(i, a); },
  conferma: v => sostituisci(...scelta(v)),

  apri(id) { memoria.corrente = id; modifica = false; conserva(); chiudi(); vai('risultato'); },
  menu: id => apriFoglio(foglioMenu(trova(id))),
  salva: id => apriFoglio(foglioNome(trova(id), memoria.salvate.includes(trova(id)) ? 'Rinomina' : 'Salva sequenza')),
  rinomina: id => { daRinominare = id; apriFoglio(foglioNome(trova(id), 'Rinomina')); },
  chiediElimina: id => apriFoglio(foglioElimina(trova(id))),
  elimina(id) {
    const prima = fotografa();
    memoria.storico = memoria.storico.filter(v => v.id !== id);
    memoria.salvate = memoria.salvate.filter(v => v.id !== id);
    conserva(); chiudi(); disegna();
    offriAnnulla('Sequenza eliminata', prima);
  },
};

let daRinominare = null; // impostato da "Rinomina": cambia il nome senza salvare una copia
foglio.addEventListener('close', () => { daRinominare = null; });

document.addEventListener('click', e => {
  completa();
  const b = e.target.closest('[data-a]');
  if (!b) return;
  // Durante il passo per passo un numero porta a quell'elemento.
  if (guida && b.closest('.disegno') && b.dataset.i && !foglio.open) return mostraPasso(b.closest('.disegno'), +b.dataset.i);
  AZIONI[b.dataset.a](b.dataset.v ?? '', b);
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
if (!semplice()) copertina($('#traccia'));
if (memoria.impostazioni.introduzione < INTRODUZIONE) setTimeout(() => { // dopo l'apertura
  if (foglio.open || pista.open) return; // si è già al lavoro: ci riprova al prossimo avvio
  memoria.impostazioni.introduzione = INTRODUZIONE; conserva();
  apriFoglio(foglioBenvenuto(0));
}, 1300);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
