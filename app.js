// Interfaccia. Tutte le regole di pattinaggio stanno in motore/.
import * as M from './motore/index.js';
import { completa, disegnaTutto, disegnaPasso, inquadra, primoPiano, rimostra } from './animazione.js';
import { immagine } from './immagine.js';

const $ = s => document.querySelector(s);
const vista = $('#vista'), foglio = $('#foglio'), pista = $('#pista');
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
const PROVA = document.documentElement.dataset; // anteprima: varianti da scegliere
let telaio = 0;
function tela(passi, azione) {
  const t = M.traccia(passi), punti = t.tratti.flatMap(x => x.punti);
  const xs = punti.map(p => p[0]), ys = punti.map(p => p[1]);
  const u = Math.max(1, (Math.max(...xs) - Math.min(...xs)) / 236), margine = 46 * u; // u: unità del disegno per ogni pixel sullo schermo
  const x0 = Math.min(...xs) - margine, y0 = Math.min(...ys) - margine;
  const largo = Math.max(...xs) + margine - x0, alto = Math.max(...ys) + margine - y0;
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
        const fino = Math.min(a, giri.find(g => g > da) ?? a), dietro = PROVA.linea && (direzione === 'B') !== (giri.filter(g => g <= da).length % 2 === 1);
        strati.push(`<path class="${piede}" stroke-width="${(spesso * u * (dietro && PROVA.linea === 'vuota' ? 1.6 : 1)).toFixed(2)}" d="M${punti.slice(da, fino + 1).map(P).join('L')}"/>`);
        da = fino;
      }
    };
    const largo = k => .9 + 2.9 * Math.sin(Math.PI / 2 * k);
    for (let k = 1; k <= passo; k++) pezzo(punta * k / passo, largo((k - .5) / passo));
    pezzo(totale - punta, 3.8);
    for (let k = passo; k > 0; k--) pezzo(totale - punta * (k - 1) / passo, largo((k - .5) / passo));
    // Tratti all'indietro: l'interno viene ritagliato, senza toccare le punte sottili a inizio e fine lama.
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
  const ritaglio = PROVA.linea ? `<mask id="${id}" maskUnits="userSpaceOnUse" ${riquadro}><rect ${riquadro} fill="#fff"/><g class="ritaglio" style="stroke-width:${(PROVA.linea === 'vuota' ? 2.7 : 8) * u}${PROVA.linea === 'vuota' ? '' : `;stroke-dasharray:${5 * u} ${9 * u}`}">${indietro.join('')}</g></mask>` : '';
  let n = 0;
  return `<svg class="disegno" data-passi="${passi.map(p => p.id)}" viewBox="0 0 ${largo.toFixed(1)} ${alto.toFixed(1)}" style="width:${(largo / u).toFixed()}px" role="img" aria-label="Traccia della sequenza, partenza in basso">
    ${ritaglio}<g class="linea"${ritaglio && ` mask="url(#${id})"`}>${linee}</g>
    <circle class="partenza ${M.ELEMENTO[passi[0].id].ingresso[0]}" r="5" ${colloca(t.tratti[0].punti[0])}/>
    ${t.fili.map(f => `<path class="freccia ${f.stato[0]}" d="M-6-5L6 0L-6 5Z" ${colloca(f.punto, ` rotate(${(-f.angolo * 180 / Math.PI).toFixed(1)})`)}/><text class="${f.stato[0]}" ${colloca(accanto(f, 28))} dy=".35em">${f.stato}</text>`).join('')}
    ${t.elementi.map((e, i) => {
      const el = M.ELEMENTO[passi[i].id], c = passi[i].collegamento;
      return `<g class="posto ${el.ingresso[0]} ${M.provvisoria(el) ? 'provvisoria' : ''}" ${colloca(accanto(e, 28))} data-a="${azione ? 'passo' : 'dettaglio'}" data-v="${azione ? i : el.id}" data-i="${i}">
        <circle class="tocco" r="21"/><circle r="${c ? 8 : 11}"/><text dy=".35em">${c ? '+' : ++n}</text></g>`;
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
  modifica: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', specchia: 'M12 3v18M9 7L4 17h5zM15 7l5 10h-5z', salva: 'M6 4h12v16l-6-4.500L6 20z',
  condividi: 'M12 15V4M8 7.500L12 3.500l4 4M5 12v8h14v-8', genera: 'M12 5v14M5 12h14', pista: 'M8 5l11 7-11 7z',
};
const tasto = (a, t, v = '', forte = '') => `<button class="${forte}" data-a="${a}" data-v="${v}"><svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="${TASTI[a]}"/></svg>${t}</button>`;
const fissi = v => modifica ? `<div class="lancio"><button class="principale" data-a="modifica">Fine</button></div>`
  : `<div class="fissi">${tasto('modifica', 'Modifica')}${tasto('specchia', 'Specchio')}${tasto('salva', memoria.salvate.includes(v) ? 'Rinomina' : 'Salva', v.id)}${tasto('condividi', 'Invia')}${tasto('genera', 'Nuova')}${tasto('pista', 'In pista', '', 'forte')}</div>`;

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
        return `<li style="--i:${i};--entra:${colore(e.ingresso)};--esce:${colore(e.uscita)}"><button class="passo ${lungo} ${p.collegamento ? 'collegamento' : ''}" data-a="${azione ? 'passo' : 'dettaglio'}" data-v="${azione ? i : p.id}" data-i="${i}">
          <span class="numero">${p.collegamento ? '+' : ++n}</span><strong>${nome(e)}</strong>${stati(e)}</button></li>`;
      }).join('') + '</ol>';
    };
    const sotto = [quanti(M.lunghezza(v)), v.focus && 'focus: ' + FOCUS[v.focus].toLowerCase(), v.ripetibilita !== 'nessuna' && RIPETI[v.ripetibilita].toLowerCase()];
    return [v.nome || 'Sequenza pronta', sotto.filter(Boolean).join(' · '), `
      ${gruppo('Vista', [premi('sequenza', 'passi', 'Passi', !disegnata), premi('sequenza', 'disegno', 'Disegno', disegnata)])}
      ${intestazione(modifica ? `Tocca ${disegnata ? 'il numero' : 'l’elemento'} da sostituire` : v.ripetibilita === 'opposto' ? 'Prima passata' : '')}
      ${lista(v.passi, true)}
      ${disegnata ? '<p class="nota">Partenza in basso, dal pallino. Tocca un numero per sapere che elemento è.</p>' : ''}
      ${disegnata && v.passi.some(p => M.provvisoria(M.ELEMENTO[p.id])) ? '<p class="nota">Numero tratteggiato: forma provvisoria, manca la traccia ufficiale.</p>' : ''}
      ${v.passi.some(p => p.collegamento) ? '<p class="nota">+ passo di collegamento, non conta nella lunghezza</p>' : ''}
      ${v.ripetibilita === 'ciclo' ? '<p class="nota">↻ Riparti dal numero 01.</p>' : ''}
      ${v.ripetibilita === 'opposto' && !modifica ? `<p class="scheda">Seconda passata, speculare</p>${lista(M.secondaPassata(v), false)}` : ''}
${PROVA.pulsanti === 'tutti' ? fissi(v) : `<div class="azioni">${modifica ? testo('modifica', 'Fine', '', true) : testo('modifica', 'Modifica') + testo('specchia', 'Specchio') + testo('genera', 'Nuova') + testo('salva', memoria.salvate.includes(v) ? 'Rinomina' : 'Salva', v.id) + testo('condividi', 'Condividi')}</div>
      ${modifica ? '' : '<div class="lancio"><button class="principale" data-a="pista">Vai in pista</button></div>'}`}`];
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
      ${gruppo('Tema', [premi('tema', 'chiaro', 'Chiaro', i.tema !== 'notte'), premi('tema', 'notte', 'Pista di notte', i.tema === 'notte')])}
      <h2>Storico</h2><p class="vuoto">Ultime ${MAX_STORICO} sequenze, salvate da sole su questo telefono. Quelle che salvi con un nome restano finché non le elimini.</p>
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

const parole = s => `${{ L: 'sinistro', R: 'destro' }[s[0]]}, ${s[2] === 'F' ? 'avanti' : 'indietro'} ${s[3] === 'O' ? 'esterno' : 'interno'}`;
let voceAccesa = !!PROVA.voce;
const zitta = () => window.speechSynthesis?.cancel();
function parla(e) {
  zitta();
  if (!voceAccesa || !window.speechSynthesis) return;
  const stesso = e.ingresso[0] === e.uscita[0];
  const f = new SpeechSynthesisUtterance(`${M.nome(e, 'it')}. ${parole(e.ingresso)}. Esci ${stesso ? parole(e.uscita).split(', ')[1] : parole(e.uscita)}.`);
  f.lang = 'it-IT'; f.rate = .95;
  const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === 'it-IT');
  if (v) f.voice = v;
  speechSynthesis.speak(f);
}
const tastoVoce = () => PROVA.voce ? `<button class="voce" data-a="voce" aria-pressed="${voceAccesa}" aria-label="Voce"><svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500z"/>${voceAccesa ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg></button>` : '';

function mostraPasso(svg, i) {
  if (guida && guida.svg !== svg) rimostra(guida.svg);
  guida = { svg, i };
  const ids = svg.dataset.passi.split(','), e = M.ELEMENTO[ids[i]];
  const numeri = [...svg.querySelectorAll('.posto text')].map(t => t.textContent), posto = numeri[i];
  const seguente = [...vista.querySelectorAll('.disegno')].at(1);
  const ultimo = i === ids.length - 1, altra = ultimo && seguente && seguente !== svg;
  const [piede, , ...resto] = M.spiega(e); // direzione e filo si leggono già nelle sigle
  pannello.innerHTML = `<div class="testata"><h2>${nome(e)}</h2>${tastoVoce()}<button class="chiudi" data-a="fineGuida" aria-label="Chiudi">✕</button></div>
    <div class="riepilogo">${stati(e)}<span>${posto === '+' ? 'Collegamento' : `Elemento ${posto} di ${numeri.filter(n => n !== '+').length}`}</span></div>
    <p>${[piede, ...resto].join(' ')}</p>
    <div class="azioni"><button class="testo" data-a="vaiPasso" data-v="${i - 1}" ${i ? '' : 'disabled'}>Indietro</button>${testo('vaiPasso', 'Ripeti', i)}
    ${altra ? testo('altraPassata', 'Altro piede', '', true) : ultimo ? testo('fineGuida', 'Fine', '', true) : testo('vaiPasso', 'Avanti', i + 1, true)}</div>`;
  pannello.hidden = false;
  document.body.classList.add('con-guida');
  disegnaPasso(svg, i, pannello.offsetHeight);
  parla(e);
}
function chiudiGuida() {
  if (!guida) return;
  if (guida.svg.isConnected) rimostra(guida.svg);
  guida = null; zitta();
  pannello.hidden = true;
  document.body.classList.remove('con-guida');
}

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
    const svg = vista.querySelector('.disegno');
    if (svg && !modifica && !inPista && !giaViste.has(svg.dataset.passi)) {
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
  modifica = false; errore = null;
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

const foglioDettaglio = (id, posizione, passi, i) => () => {
  const e = M.ELEMENTO[id];
  return `<div class="testata"><h2 id="foglio-titolo">${nome(e)}</h2><span class="livello" aria-label="Livello ${e.livello}">${e.livello}</span></div>
    ${stati(e)}${passi ? `<div class="zoom" data-i="${i}">${tela(passi)}</div>` : ''}<h3>In parole semplici</h3>${M.spiega(e).map(t => `<div>${t}</div>`).join('')}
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

const foglioMenu = v => () => `<h2 id="foglio-titolo">${esc(titoloDi(v))}</h2><div class="elenco">
  ${riga('apri', v.id, 'Apri')}${riga('rinomina', v.id, 'Rinomina')}
  ${memoria.salvate.includes(v) ? '' : riga('salva', v.id, 'Salva con un nome')}${riga('chiediElimina', v.id, 'Elimina')}</div>
  <div class="azioni">${testo('chiudi', 'Chiudi')}</div>`;

const foglioElimina = v => () => `<h2 id="foglio-titolo">Eliminare “${esc(titoloDi(v))}”?</h2>
  <div class="azioni">${testo('chiudi', 'Annulla')}${testo('elimina', 'Elimina', v.id, true)}</div>`;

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
  let n = 0;
  const righe = v.passi.map(p => { const e = M.ELEMENTO[p.id]; return { numero: p.collegamento ? '+' : String(++n), nome: nome(e), entra: e.ingresso, esce: e.uscita }; });
  try {
    const blob = await immagine(quadro.firstElementChild, {
      titolo: titoloDi(v), righe,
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
function passoPista(i) {
  inPista.i = i;
  const v = trova(memoria.corrente), svg = pista.querySelector('.disegno'), { passi, seconda } = inPista;
  const e = i < 0 ? null : M.ELEMENTO[passi[i].id], ultimo = i === passi.length - 1;
  const totale = passi.filter(p => !p.collegamento).length, posto = passi.slice(0, i + 1).filter(p => !p.collegamento).length;
  pista.querySelector('.cima div').innerHTML = e
    ? `<h2>${nome(e)}</h2><p>${stati(e)}<span>${passi[i].collegamento ? 'collegamento' : `${posto} di ${totale}`}</span></p>`
    : `<h2>${seconda ? 'Altro piede' : esc(titoloDi(v))}</h2><p>${quanti(totale)}, si parte dal basso</p>`;
  const avanti = i < 0 ? ['passoPista', 'Inizia', 0] : !ultimo ? ['passoPista', 'Avanti', i + 1]
    : v.ripetibilita === 'opposto' ? ['altraPista', 'Altro piede'] : ['passoPista', 'Da capo', 0];
  pista.querySelector('.base').innerHTML = (i < 0 ? testo('specchia', 'Specchio') : testo('passoPista', 'Indietro', i - 1)) + testo(avanti[0], avanti[1], avanti[2] ?? '', true);
  if (i < 0) { rimostra(svg); inquadra(svg, null, 500); } else { disegnaPasso(svg, i); parla(e); }
}
pista.addEventListener('close', () => { inPista = null; zitta(); veglia?.release(); veglia = null; completa(); pista.innerHTML = ''; });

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
  voce(_, b) {
    voceAccesa = !voceAccesa; b.outerHTML = tastoVoce();
    if (!voceAccesa) zitta();
    else if (inPista) { if (inPista.i >= 0) parla(M.ELEMENTO[inPista.passi[inPista.i].id]); }
    else if (guida) parla(M.ELEMENTO[guida.svg.dataset.passi.split(',')[guida.i]]);
  },
  pista: () => apriPista(),
  passoPista: i => passoPista(+i),
  ripetiPista: () => passoPista(inPista.i < 0 ? 0 : inPista.i),
  altraPista: () => apriPista(!inPista.seconda, 0),
  esciPista: () => pista.close(),
  condividi,
  invia: () => navigator.share({ files: [pronta.file] }).then(chiudi, () => {}), // annullata: il foglio resta aperto
  // La stessa sequenza, con l'altro piede. Un secondo tocco la rimette com'era.
  specchia() {
    const v = trova(memoria.corrente);
    v.passi = M.secondaPassata(v);
    if (v.focus) v.focus = v.focus === 'L' ? 'R' : 'L';
    conserva(); disegna();
    if (inPista) apriPista(); else scrollTo(0, 0);
  },
  indietro: () => vai(origine[vistaAttuale()]),
  rivedi: (_, b) => { chiudiGuida(); disegnaTutto(b.closest('.traccia').querySelector('.disegno')); },
  guida: (_, b) => mostraPasso(b.closest('.traccia').querySelector('.disegno'), 0),
  vaiPasso: i => mostraPasso(guida.svg, +i),
  altraPassata: () => mostraPasso(vista.querySelectorAll('.disegno')[1], 0),
  fineGuida: chiudiGuida,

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

  passo: i => modifica ? apriFoglio(foglioSostituisci(+i)) : apriDettaglio(trova(memoria.corrente).passi, +i, +i),
  dettaglio: (_, b) => apriDettaglio(M.secondaPassata(trova(memoria.corrente)), +b.dataset.i),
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
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
