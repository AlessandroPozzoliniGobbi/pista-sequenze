// Interfaccia. Tutte le regole di pattinaggio stanno in motore/.
import * as M from './motore/index.js';
import { completa, disegnaTutto, disegnaPasso, inquadra, primoPiano, rimostra } from './animazione.js';
import { locandina } from './immagine.js';
import { coricata, semplice, simbolo } from './grafica.js';
import { parla as pronuncia, preparaVoce, zitta } from './voce.js';
import { azzeraVista } from './tocco.js';
import { riassumi, giaVotata, delGiorno } from './statistiche.js';
import { scheda } from './schede.js';
import { avviaComparse } from './comparse.js';

const $ = s => document.querySelector(s);
const vista = $('#vista'), foglio = $('#foglio'), pista = $('#pista');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);

// ---- Memoria locale ----------------------------------------------------------

const CHIAVE = 'pista-sequenze-v1';
const MAX_STORICO = 10, MAX_DIARIO = 1000;
const memoria = {
  opzioni: structuredClone(M.OPZIONI_BASE),
  impostazioni: { lingua: 'it', formato: 'compatto', sequenza: 'passi', tema: 'auto', grafica: 'completa', voce: true, debole: null, introduzione: 0, mascotte: 'si' }, // sequenza: 'passi' | 'disegno'; tema: 'auto' | 'chiaro' | 'notte'
  storico: [], salvate: [], corrente: null, // corrente: id della sequenza aperta
  diario: [], // prove in pista: { quando, esito, passi: [id] }. Resta anche quando una sequenza esce dallo storico
  bozza: { stato: 'L-FO', passi: [] }, // sequenza che si sta costruendo a mano
  sezione: null, // l'ultima aperta tra 'salvate', 'preferite' e 'cronologia'
  cartelle: [], // per le sequenze salvate: { id, nome, dentro }, dove dentro è la cartella che la contiene o null. Ogni sequenza sta in un posto solo
  mascotte: {}, // che cosa ricorda il fantasmino: { saluto: giorno dell'ultimo saluto }
  giorno: null, // l'elemento del giorno: { data, famiglia }
  livelli: {}, // difficoltà cambiate nelle schede: { id elemento: 'F' | 'M' | 'D' }
  versione: 2,
  preset: null, // ultimo preset usato: "Nuova" ne genera un'altra uguale
};
const INTRODUZIONE = 1; // da aumentare per mostrare di nuovo la guida iniziale a tutti
try {
  const letta = JSON.parse(localStorage.getItem(CHIAVE));
  if (letta) {
    memoria.preset = letta.preset ?? null;
    memoria.sezione = letta.sezione ?? null;
    const valida = v => M.verifica(v).length === 0;
    Object.assign(memoria.opzioni, letta.opzioni);
    memoria.opzioni.varianti = { ...M.OPZIONI_BASE.varianti, ...letta.opzioni?.varianti };
    memoria.opzioni.escluse = memoria.opzioni.escluse.filter(f => !M.FAMIGLIA[f]?.ritirata);
    if (M.FAMIGLIA[memoria.opzioni.partenza]?.ritirata) memoria.opzioni.partenza = null;
    Object.assign(memoria.impostazioni, letta.impostazioni);
    memoria.storico = letta.storico.filter(valida);
    memoria.salvate = letta.salvate.filter(valida);
    memoria.corrente = letta.corrente;
    memoria.cartelle = letta.cartelle ?? [];
    memoria.mascotte = letta.mascotte ?? {};
    memoria.giorno = letta.giorno ?? null;
    memoria.livelli = letta.livelli ?? {};
    M.impostaLivelli(memoria.livelli);
    if (letta.bozza?.passi.every(p => M.ELEMENTO[p.id])) memoria.bozza = letta.bozza;
    memoria.diario = letta.diario ?? [...memoria.storico, ...memoria.salvate].flatMap(v => (v.prove ?? []).map(p => ({ ...p, passi: v.passi.map(x => x.id) })));
    // Prima della versione 2 "Chiaro" era il valore di partenza, non una scelta.
    if (!letta.versione && memoria.impostazioni.tema === 'chiaro') memoria.impostazioni.tema = 'auto';
  }
} catch { /* memoria assente o illeggibile: si parte da zero */ }

document.documentElement.dataset.grafica = memoria.impostazioni.grafica;
const scuro = matchMedia('(prefers-color-scheme: dark)');
const applicaTema = () => { const { tema } = memoria.impostazioni; document.documentElement.dataset.tema = tema === 'auto' ? scuro.matches ? 'notte' : 'chiaro' : tema; };
scuro.addEventListener('change', applicaTema);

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
  riscaldamento: { nome: 'Riscaldamento', sotto: '6 facili', opzioni: { lunghezza: 6, livelli: ['F'], tag: ['fluidita'] } },
  debole: { nome: 'Piede debole', sotto: 'Scegli', opzioni: { lunghezza: 8 } }, // il focus viene dalle impostazioni
  cluster: { nome: 'Cluster', sotto: '3 turni', crea: M.generaCluster },
};
const RITIRATI = { tre: 'Solo tre', sfida: 'Sfida' }; // preset non più proposti: le sequenze salvate tengono il loro titolo
const nomePreset = id => PRESET[id]?.nome ?? RITIRATI[id];
const RIPETI = { nessuna: 'Nessuna', ciclo: 'Ciclo', opposto: 'Piede opposto' };
const ERRORI = {
  partenza_esclusa: 'L’elemento di partenza è escluso nelle opzioni avanzate. Riammettilo o scegline un altro.',
  partenza_livello: 'L’elemento di partenza non esiste nella difficoltà scelta. Cambia difficoltà o partenza.',
  cluster: 'Con queste scelte il cluster non entra nella sequenza. Riammetti qualche turno difficile, allunga la sequenza o togli il cluster.',
  nessun_elemento: 'Con queste esclusioni e questa difficoltà non resta nessun elemento. Togli qualche esclusione.',
  impossibile: 'Nessuna sequenza rispetta tutte queste scelte. Togli un’esclusione, cambia la ripetibilità o attiva i collegamenti.',
};
const lingua = () => memoria.impostazioni.lingua;
const nome = e => M.nome(e, lingua());
const nomeFamiglia = id => M.FAMIGLIA[id][lingua()];
// Pieno = avanti, contorno = indietro.
const stato = s => `<span class="stato ${s[0]} ${s[2]}">${M.stato(s, memoria.impostazioni.formato, lingua())}</span>`;
const stati = e => `<span class="stati ${memoria.impostazioni.formato}">${stato(e.ingresso)}<i>→</i>${stato(e.uscita)}</span>`;
const cartella = id => memoria.cartelle.find(c => c.id === id);
const cartellaDi = v => cartella(v.cartella);
const dentroA = id => memoria.cartelle.filter(c => (cartella(c.dentro)?.id ?? null) === (id || null)).sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true }));
/** Dalla cartella più esterna a questa. */
const percorso = id => { const c = cartella(id); return c ? [...percorso(c.dentro), c] : []; };
/** Le sequenze salvate in una cartella e in tutte quelle che contiene. */
const sequenzeIn = id => [...memoria.salvate.filter(v => v.cartella === id), ...dentroA(id).flatMap(c => sequenzeIn(c.id))];
const quanteSequenze = n => `${n} sequenz${n === 1 ? 'a' : 'e'}`, quanteCartelle = n => `${n} cartell${n === 1 ? 'a' : 'e'}`;
const quanti = n => `${n} element${n === 1 ? 'o' : 'i'}`;
const titoloDi = v => v.nome || (v.da && `${v.da}, modificata`) || nomePreset(v.preset) || (v.manuale ? 'Costruita a mano' : v.stile === 'step' ? 'Step sequence libera' : v.tag.map(t => TAG[t]).join(' + ') || 'Allenamento libero');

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
const gruppo = (titolo, bottoni, classe = 'segmenti', dove = '') => `<fieldset class="${dove}"><legend>${titolo}</legend><div class="${classe}">${bottoni.join('')}</div></fieldset>`;
const inRiga = (titolo, bottoni) => gruppo(titolo, bottoni, 'segmenti', 'in-riga'); // etichetta a sinistra, scelte a destra
const giriCorti = v => v.id.replace(/^(\d)\.5$/, '$1½'); // twizzle: 1, 1½, 2…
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
  // La linea si assottiglia dove la lama prende e lascia il ghiaccio, ed è tratteggiata all'indietro. Niente maschera: su Safari ridipingerla a ogni fotogramma blocca l'app.
  const lama = ({ piede, punti, direzione, giri }) => {
    const lungo = [0];
    punti.forEach((p, i) => { if (i) lungo.push(lungo[i - 1] + Math.hypot(p[0] - punti[i - 1][0], p[1] - punti[i - 1][1])); });
    const totale = lungo.at(-1), punta = Math.min(40 * u, totale / 2), passo = 8, capi = [0, ...giri, punti.length - 1];
    const tagli = capi.map(i => lungo[i]), tratteggi = [], vuoti = [];
    for (let k = 1; k <= passo; k++) tagli.push(punta * k / passo, totale - punta * k / passo);
    capi.slice(1).forEach((fine, k) => {
      if ((direzione === 'B') === (k % 2 === 1)) return;
      const da = lungo[capi[k]] + (k ? 5 : 20) * u, a = lungo[fine] - (k < giri.length ? 5 : 20) * u; // le punte restano piene
      if (a <= da) return;
      tratteggi.push([da, a]); tagli.push(da, a);
      for (let x = da; x < a; x += 14 * u) { const q = [x, Math.min(a, x + 5 * u)]; vuoti.push(q); tagli.push(...q); }
    });
    tagli.sort((x, y) => x - y);
    let i = 0, da = punti[0], prima = 0, linea = '';
    for (const l of tagli) {
      if (l - prima < 1e-6) continue;
      const q = [da], m = (prima + l) / 2, bordo = Math.min(m, totale - m), dentro = ([x, y]) => m > x && m < y;
      while (i < punti.length - 1 && lungo[i] < l - 1e-6) { if (lungo[i] > prima + 1e-6) q.push(punti[i]); i++; }
      const t = (l - lungo[i - 1]) / (lungo[i] - lungo[i - 1]);
      q.push(da = [0, 1].map(k => punti[i - 1][k] + (punti[i][k] - punti[i - 1][k]) * t));
      const spesso = bordo < punta ? .9 + 2.9 * Math.sin(Math.PI / 2 * (Math.floor(bordo / punta * passo) + .5) / passo) : 3.8;
      // I vuoti restano nella linea, invisibili: la lama ci passa sopra senza saltare.
      linea += `<path class="${piede}" stroke-width="${(spesso * u).toFixed(2)}"${vuoti.some(dentro) ? ' stroke-opacity="0"' : ''}${tratteggi.some(dentro) ? ' style="stroke-linecap:butt"' : ''} d="M${q.map(P).join('L')}"/>`;
      prima = l;
    }
    return linea;
  };
  const linee = t.tratti.map(lama).join(''), id = `linea${telaio++}`;
  const cifre = M.numeri(passi);
  return `<svg class="disegno" data-passi="${passi.map(p => p.id)}" viewBox="0 0 ${largo.toFixed(1)} ${alto.toFixed(1)}" style="width:${(largo / u).toFixed()}px" role="img" aria-label="Traccia della sequenza, partenza in basso">
    ${!semplice() ? `<use class="solco-luce" href="#${id}" transform="translate(${1.3 * u} ${1.7 * u})"/><use class="solco-ombra" href="#${id}" transform="translate(${-.9 * u} ${-1.1 * u})"/>` : ''}<g class="linea" id="${id}">${linee}</g>
    <circle class="partenza ${M.ELEMENTO[passi[0].id].ingresso[0]}" r="5" ${colloca(t.tratti[0].punti[0])}/>
    ${t.fili.map(f => `<path class="freccia ${f.stato[0]}" d="M-6-5L6 0L-6 5Z" ${colloca(f.punto, ` rotate(${(-f.angolo * 180 / Math.PI).toFixed(1)})`)}/><text class="${f.stato[0]}" ${colloca(accanto(f, 28))} dy=".35em">${f.stato}</text>`).join('')}
    ${t.elementi.map((e, i) => {
      const el = M.ELEMENTO[passi[i].id], c = passi[i].collegamento;
      return `<g class="posto ${el.ingresso[0]} ${M.provvisoria(el) ? 'provvisoria' : ''} ${azione && bloccati?.has(i) ? 'fermo' : ''}" ${colloca(accanto(e, 28))} data-a="${azione ? 'passo' : 'dettaglio'}" data-v="${azione ? i : el.id}" data-i="${i}">
        <circle class="tocco" r="21"/><circle r="${c ? 8 : 11}"/><text class="cifra" dy=".35em">${cifre[i]}</text>${nomi[i] ? nomi[i].righe.map((t, k, l) => `<text class="nome" x="${nomi[i].dx}" y="${nomi[i].dy + (k - (l.length - 1) / 2) * 14}" dy=".35em" style="text-anchor:${nomi[i].lato}">${t}</text>`).join('') : ''}</g>`;
    }).join('')}</svg>`;
}
const disegno = (passi, azione) => `<div class="traccia">${tela(passi, azione)}</div>`;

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

// La scheda di un elemento a colpo d'occhio: che cosa cambia tra ingresso e uscita, poi rotazione e curva.
const testata = (titolo, e) => `<div class="testata"><h2 id="foglio-titolo">${titolo}</h2>${e ? `<span class="livello ${e.livello}">${LIVELLI[e.livello]}</span>` : ''}<button class="chiudi" data-a="chiudi" aria-label="Chiudi">✕</button></div>`;
const segno = d => `<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const fatti = e => {
  const { righe, rotazione: r, stessaCurva } = M.dati(e);
  return `<ul class="fatti"><li>${segno(righe[0].cambia ? 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4' : 'M12 4v16M7 15l5 5 5-5')}<span><b>${righe[0].cambia ? 'Cambia' : 'Stesso'}</b>piede</span></li>
    <li>${segno(!r ? 'M5 12h14' : r.senso === 'CW' ? 'M19 12a7 7 0 1 1-2.300-5.200M19 4.500v4h-4' : 'M5 12a7 7 0 1 0 2.300-5.200M5 4.500v4h4')}<span><b>${r ? r.nome : 'Nessuna'}</b>${r ? r.verso : 'rotazione'}</span></li>
    <li>${segno(stessaCurva ? 'M7 20C17 17 17 7 7 4' : 'M8 20c10-3 8-8 4-8s-6-5 4-8')}<span><b>${stessaCurva ? 'Stessa' : 'Opposta'}</b>curva</span></li></ul>`;
};
const schema = e => `<table class="schema"><thead><tr><td></td><th scope="col">Entri${stato(e.ingresso)}</th><td></td><th scope="col">Esci${stato(e.uscita)}</th></tr></thead>
  <tbody>${M.dati(e).righe.map(r => `<tr class="${r.cambia ? 'cambia' : ''}"><th scope="row">${r.titolo}</th><td>${r.entra}</td><td aria-label="${r.cambia ? 'cambia in' : 'resta'}">${r.cambia ? '→' : '='}</td><td><span>${r.esce}</span></td></tr>`).join('')}</tbody></table>${fatti(e)}`;

// ---- Viste -------------------------------------------------------------------------

let errore = null, modifica = false, appenaGenerata = false;
let bloccati = null; // in "Blocca e rigenera": indici dei passi da tenere

const TASTI = {
  altro: 'M5 19L15 9M13 7l4 4M18 3v4M16 5h4M6 4v3M4.500 5.500h3M19 14v3M17.500 15.500h3',
  blocca: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', rivedi: 'M5 12a7 7 0 1 0 2.300-5.200M5 4.500v4h4', guida: 'M5 6l7 6-7 6zM13 6l7 6-7 6z', modifica: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', specchia: 'M12 3v18M9 7L4 17h5zM15 7l5 10h-5z', salva: 'M6 4h12v16l-6-4.500L6 20z',
  condividi: 'M12 15V4M8 7.500L12 3.500l4 4M5 12v8h14v-8', genera: 'M12 5v14M5 12h14', pista: 'M8 5l11 7-11 7z',
};
const CARTELLA = 'M3 7.500V18a1.500 1.500 0 0 0 1.500 1.500h15A1.500 1.500 0 0 0 21 18V9a1.500 1.500 0 0 0-1.500-1.500H12L10 5H4.500A1.500 1.500 0 0 0 3 6.500z';
const SEGNI = { apri: 'M5 19L19 5M9 5h10v10', nome: TASTI.modifica, salva: TASTI.salva, elimina: 'M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7M10.500 11v5M13.500 11v5',
  sposta: `${CARTELLA}M9 13.500h6M12.500 11l2.500 2.500-2.500 2.500`, nuova: `${CARTELLA}M12 10.800v5.400M9.300 13.500h5.400`, preferite: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.050 5.900L12 16.850 6.750 19.700l1.050-5.900L3.500 9.700l5.900-.8z', cronologia: 'M12 7.500V12l3 2M12 4a8 8 0 1 0 .01 0' };
const icona = n => `<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="${TASTI[n]}"/></svg>`;
const tasto = (a, t, v = '', forte = '') => `<button class="${forte}" data-a="${a}" data-v="${v}">${icona(a)}${t}</button>`;
const fissi = () => bloccati ? `<div class="lancio due"><button class="testo" data-a="blocca">Fine</button><button class="principale" data-a="rigenera" ${bloccati.size === trova(memoria.corrente).passi.length ? 'disabled' : ''}>${bloccati.size ? 'Rigenera gli altri' : 'Rigenera tutto'}</button></div>` : modifica ? `<div class="lancio"><button class="principale" data-a="modifica">Fine</button></div>`
  : `<div class="fissi">${tasto('altro', 'Strumenti')}${tasto('pista', 'In pista')}${tasto('genera', 'Nuova sequenza', '', 'forte')}</div>`;

// Che cosa si sta per generare, in una frase.
function riepilogo(o) {
  const livelli = o.livelli.length ? `difficoltà ${['F', 'M', 'D'].filter(l => o.livelli.includes(l)).map(l => LIVELLI[l]).join(' e ')}` : 'ogni difficoltà';
  return [quanti(o.lunghezza), o.cluster && 'uno è un cluster di 3 turni', livelli, o.focus && `focus ${FOCUS[o.focus].toLowerCase()}`, o.partenza && `si parte da ${nomeFamiglia(o.partenza)}`,
    ...o.tag.map(t => TAG[t].toLowerCase()), { ciclo: 'finisce come comincia', opposto: 'poi speculare con l’altro piede' }[o.ripetibilita]].filter(Boolean).join(', ');
}

// ---- Storico: filtri e preferite ----
const filtro = { livello: '', piede: '' };
let periodo = 'mese'; // statistiche: 'mese' | 'sempre'
const difficolta = v => 'FMD'[Math.max(...v.passi.map(p => 'FMD'.indexOf(M.ELEMENTO[p.id].livello)))];
const piedeDi = v => { // il piede scelto come focus, altrimenti quello che lavora di più
  const n = v.passi.filter(p => M.ELEMENTO[p.id].ingresso[0] === 'L').length * 2 - v.passi.length;
  return v.focus ?? (n > 0 ? 'L' : n < 0 ? 'R' : '');
};
const passa = v => (!filtro.livello || difficolta(v) === filtro.livello) && (!filtro.piede || piedeDi(v) === filtro.piede);

// Da "Sequenza" dentro una cartella: finché si resta tra generatore, costruttore e risultato, le nuove sequenze vanno lì.
let destinazione = null, inCorso = null; // inCorso: l'ultima creata così; finché ci si lavora si cambia lei, non una copia
const bandiera = () => cartella(destinazione) ? `<div class="destinazione">${segno(CARTELLA)}<span>Andrà in <b>${esc(cartella(destinazione).nome)}</b></span><button data-a="togliDestinazione" aria-label="Non metterla nella cartella">✕</button></div>` : '';
// Una sequenza già votata oggi mostra il voto e un tasto per correggerlo. Dal giorno dopo si può votare di nuovo.
let correggi = null; // id della sequenza di cui si sta correggendo il voto
const votoDiOggi = v => { const p = v.prove?.at(-1); return p && new Date(p.quando).toDateString() === new Date().toDateString() ? p : null; };
function voto(v) {
  const ultimo = v.prove?.at(-1), oggi = votoDiOggi(v), aperto = correggi === v.id;
  if (oggi && !aperto) return `<section class="voto dato"><p>Com’è andata: <b>${ESITI[oggi.esito].toLowerCase()}</b></p>${testo('correggiVoto', 'Modifica voto', v.id)}</section>`;
  return `<section class="voto"><h2>Com’è andata?</h2><div class="segmenti">${Object.entries(ESITI).map(([k, t]) => premi('valuta', k, t, oggi?.esito === k)).join('')}</div>${ultimo && !oggi ? `<p class="nota">L’ultima volta: ${ESITI[ultimo.esito].toLowerCase()}, ${quando(ultimo.quando).toLowerCase()}</p>` : ''}</section>`;
}
// Una famiglia con varianti sta in una riga sola: il nome e un pulsante per variante.
const conVarianti = ([e, ...altre]) => `<div class="riga varianti ${e.famiglia}"><span>${simbolo(e.famiglia)}<span>${nomeFamiglia(e.famiglia)}<small>${e.famiglia === 'twizzle' ? 'quanti giri' : `esce ${e.uscita}`}</small></span></span><div class="segmenti">${[e, ...altre].map(x =>
  `<button data-a="aggiungi" data-v="${x.id}" aria-label="${nome(x)}, esce ${x.uscita}">${e.famiglia === 'twizzle' ? giriCorti({ id: x.variante }) : M.FAMIGLIA[e.famiglia].varianti.find(v => v.id === x.variante)[lingua()]}</button>`).join('')}</div></div>`;

const VISTE = {
  genera() {
    const o = memoria.opzioni, avanzate = [];
    if (o.stile === 'step') avanzate.push('step sequence');
    if (o.escluse.length) avanzate.push(`${o.escluse.length} esclus${o.escluse.length === 1 ? 'a' : 'e'}`);
    if (o.collegamenti) avanzate.push('collegamenti attivi');
    return ['Generatore', '', `
      ${bandiera()}<div class="preset">${Object.entries(PRESET).map(([id, p]) => `<button data-a="preset" data-v="${id}"><strong>${p.nome}</strong><small>${id === 'debole' && memoria.impostazioni.debole ? FOCUS[memoria.impostazioni.debole] : p.sotto}</small></button>`).join('')}</div>
      <div class="elenco affiancate">${riga('vai', 'costruisci', 'Costruisci', memoria.bozza.passi.length ? `A metà: ${quanti(M.lunghezza(memoria.bozza))}` : '', '›')}${riga('vai', 'schede', 'Schede', '', '›')}</div>
      <div class="elenco scelte-base"><div class="riga lunghezza"><span>Lunghezza</span>
        <button data-a="lunghezza" data-v="-1" aria-label="Un elemento in meno" ${o.lunghezza <= M.LUNGHEZZA_MIN ? 'disabled' : ''}>−</button>
        <output aria-live="polite" aria-label="${quanti(o.lunghezza)}">${o.lunghezza}</output>
        <button data-a="lunghezza" data-v="1" aria-label="Un elemento in più" ${o.lunghezza >= M.LUNGHEZZA_MAX ? 'disabled' : ''}>+</button></div>
      <div class="affiancate">${riga('scegliPartenza', '', 'Partenza', o.partenza ? nomeFamiglia(o.partenza) : 'Qualsiasi', '⌄')}${riga('avanzate', '', 'Avanzate', avanzate.join(', ') || 'Varianti, esclusioni', '+')}</div></div>
      ${inRiga('Focus', [['', 'Nessuno'], ['L', 'Sinistro'], ['R', 'Destro']].map(([v, t]) => premi('focus', v, t, (o.focus ?? '') === v)))}
      ${gruppo('Obiettivo', Object.entries(TAG).map(([v, t]) => premi('tag', v, t.replaceAll(' ', ''), o.tag.includes(v))), 'segmenti')}
      ${inRiga('Difficoltà', [premi('livello', '', 'Tutte', !o.livelli.length), ...['F', 'M', 'D'].map(l => premi('livello', l, l, o.livelli.includes(l)))])}
      ${inRiga('Cluster', [premi('cluster', '', 'No', !o.cluster), premi('cluster', '1', 'Uno', o.cluster)])}
      ${inRiga('Ripetibile', Object.entries({ nessuna: 'No', ciclo: 'Ciclo', opposto: 'Altro piede' }).map(([v, t]) => premi('ripeti', v, t, o.ripetibilita === v)))}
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
      const cifre = M.numeri(passi);
      const lungo = memoria.impostazioni.formato === 'esteso' ? 'lungo' : '';
      return `<ol class="${modifica && azione ? 'modifica' : bloccati && azione ? 'blocca' : ''} ${appenaGenerata ? 'entra' : ''}">` + passi.map((p, i) => {
        const e = M.ELEMENTO[p.id];
        const colore = s => s[0] === 'L' ? 'var(--sinistro)' : 'var(--destro)';
        return `<li style="--i:${i};--entra:${colore(e.ingresso)};--esce:${colore(e.uscita)}"><button class="passo ${lungo} ${p.collegamento ? 'collegamento' : ''}" data-a="${azione ? 'passo' : 'dettaglio'}" data-v="${azione ? i : p.id}" data-i="${i}"${bloccati && azione ? ` aria-pressed="${bloccati.has(i)}"` : ''}>
          <span class="numero">${cifre[i]}</span>${simbolo(e.famiglia)}<strong>${nome(e)}${p.cluster && cifre[i].length > 1 ? '<small>Cluster</small>' : ''}</strong>${stati(e)}</button></li>`;
      }).join('') + '</ol>';
    };
    const sotto = [quanti(M.lunghezza(v)), v.focus && 'focus: ' + FOCUS[v.focus].toLowerCase(), v.ripetibilita !== 'nessuna' && RIPETI[v.ripetibilita].toLowerCase(), cartellaDi(v) && memoria.salvate.includes(v) && `in ${cartellaDi(v).nome}`];
    return [v.nome || (v.da && titoloDi(v)) || nomePreset(v.preset) || 'Sequenza pronta', sotto.filter(Boolean).join(' · '), `
      <div class="riga-vista"><div class="segmenti" role="group" aria-label="Vista">${premi('sequenza', 'passi', 'Passi', !disegnata)}${premi('sequenza', 'disegno', 'Disegno', disegnata)}</div>
        ${disegnata && !modifica && !bloccati ? [['rivedi', 'Rivedi'], ['guida', 'Passo per passo']].map(([a, t]) => `<button class="tondo" data-a="${a}" aria-label="${t}">${icona(a)}</button>`).join('') : ''}</div>
      ${intestazione(bloccati ? `Tocca ${disegnata ? 'i numeri' : 'gli elementi'} da tenere` : modifica ? `Tocca ${disegnata ? 'il numero' : 'l’elemento'} da sostituire` : v.ripetibilita === 'opposto' ? 'Prima passata' : '')}
      ${lista(v.passi, true)}
      ${!disegnata && v.passi.some(p => p.collegamento) ? '<p class="nota">+ passo di collegamento, non conta nella lunghezza</p>' : ''}
      ${!disegnata && v.ripetibilita === 'ciclo' ? '<p class="nota">↻ Riparti dal numero 01.</p>' : ''}
      ${v.ripetibilita === 'opposto' && !modifica && !bloccati ? `<p class="scheda">Seconda passata, speculare</p>${lista(M.secondaPassata(v), false)}` : ''}
      ${modifica || bloccati ? '' : voto(v)}
      ${fissi()}`];
  },

  storico() {
    const carta = v => `<div class="carta"><button class="apri" data-a="apri" data-v="${v.id}"><strong>${esc(titoloDi(v))}</strong>
      <span class="impronta" aria-hidden="true">${v.passi.filter(p => !p.collegamento).map(p => { const s = M.ELEMENTO[p.id].ingresso; return `<i class="${s[0]} ${s[2]}"></i>`; }).join('')}</span>
      <small>${quanti(M.lunghezza(v))} · ${LIVELLI[difficolta(v)]}${v.focus ? ` · focus ${FOCUS[v.focus].toLowerCase()}` : ''} · ${v.prove?.length ? `<b>Provata${v.prove.length > 1 ? ` ${v.prove.length} volte` : ''}, ${ESITI[v.prove.at(-1).esito].toLowerCase()}</b> · ${quando(v.prove.at(-1).quando)}` : quando(v.creata)}</small></button>
      <button class="stella" data-a="preferita" data-v="${v.id}" aria-pressed="${!!v.preferita}" aria-label="Preferita: ${esc(titoloDi(v))}"><svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.050 5.900L12 16.850 6.750 19.700l1.050-5.900L3.500 9.700l5.900-.8z"/></svg></button>
      <button class="menu" data-a="menu" data-v="${v.id}" aria-label="Azioni per ${esc(titoloDi(v))}">⋯</button></div>`;
    const contenuto = (id, n) => [dentroA(id).length && quanteCartelle(dentroA(id).length), n && quanteSequenze(n)].filter(Boolean).join(', ') || 'Vuota';
    const sezioni = { salvate: ['Salvate', memoria.salvate], preferite: ['Preferite', [...memoria.salvate, ...memoria.storico].filter(v => v.preferita)], cronologia: ['Cronologia', memoria.storico] };
    const qui = cartella(location.hash.split('/')[1]), quale = qui ? 'salvate' : memoria.sezione ?? (memoria.salvate.length ? 'salvate' : 'cronologia'), lista = qui ? sequenzeIn(qui.id) : sezioni[quale][1], viste = lista.filter(passa), filtri = filtro.livello || filtro.piede;
    const vuota = { salvate: 'Nessuna sequenza salvata.<br>Per salvarne una, aprila e tocca Strumenti, poi Salva.', preferite: 'Nessuna preferita.<br>Tocca la stellina accanto a una sequenza per ritrovarla qui.', cronologia: 'Nessuna sequenza generata.' }[quale];
    // Si entra in una cartella alla volta: prima le cartelle che contiene, poi le sequenze.
    const cartelle = quale !== 'salvate' ? [] : dentroA(qui?.id).map(c => [c, sequenzeIn(c.id).filter(passa).length]).filter(([, n]) => n || !filtri);
    const sciolte = viste.filter(v => quale !== 'salvate' || cartellaDi(v)?.id === qui?.id);
    return [qui?.nome ?? 'Sequenze', qui ? contenuto(qui.id, lista.length) : { salvate: 'Restano sempre', preferite: 'Con la stellina', cronologia: `Le ultime ${MAX_STORICO}` }[quale], `
      ${qui ? `<nav class="percorso" aria-label="Percorso">${[{ id: '', nome: 'Salvate' }, ...percorso(qui.id)].map((c, i, t) => i === t.length - 1 ? `<b aria-current="page">${esc(c.nome)}</b>` : `<button data-a="entra" data-v="${c.id}">${esc(c.nome)}</button><i aria-hidden="true">›</i>`).join('')}</nav>` : `<div class="segmenti sezioni" role="group" aria-label="Sezione">${Object.entries(sezioni).map(([k, [t]]) => premi('sezione', k, t, k === quale)).join('')}</div>`}
      ${memoriaAttiva ? '' : '<p class="errore">Il telefono non permette di salvare: alla chiusura le sequenze andranno perse.</p>'}
      ${lista.length > 3 || filtri ? `<div class="filtri">${inRiga('Difficoltà', [['', 'Tutte'], ['F', 'Facile'], ['M', 'Media'], ['D', 'Difficile']].map(([v, t]) => premi('filtraLivello', v, t, filtro.livello === v)))}
      ${inRiga('Piede', [['', 'Tutti'], ['L', 'Sinistro'], ['R', 'Destro']].map(([v, t]) => premi('filtraPiede', v, t, filtro.piede === v)))}</div>` : ''}
      ${cartelle.map(([c, n]) => `<div class="cartella"><button data-a="entra" data-v="${c.id}"><span class="icona-cartella">${segno(CARTELLA)}</span><strong>${esc(c.nome)}<small>${contenuto(c.id, n)}</small></strong></button><button class="menu" data-a="menuCartella" data-v="${c.id}" aria-label="Azioni per la cartella ${esc(c.nome)}">⋯</button></div>`).join('')}
      ${sciolte.map(carta).join('')}
      ${viste.length || cartelle.length ? '' : lista.length ? `<p class="vuoto">Nessuna sequenza con questi filtri.</p><div class="azioni">${testo('togliFiltri', 'Togli i filtri')}</div>` : `<div class="niente">${segno(qui ? CARTELLA : SEGNI[quale] ?? SEGNI.salva)}<p>${qui ? 'Cartella vuota.<br>Crea qui una sequenza, oppure spostane una con ⋯.' : vuota}</p></div>`}
      ${quale === 'salvate' ? `<div class="nuovi">${qui ? `<button class="riga nuova-cartella" data-a="nuovaSequenza" data-v="${qui.id}">${segno('M12 5v14M5 12h14')}Sequenza</button>` : ''}<button class="riga nuova-cartella" data-a="nuovaCartella" data-v="">${segno(SEGNI.nuova)}${qui ? 'Cartella' : 'Nuova cartella'}</button></div>` : ''}`];
  },

  costruisci() {
    const { stato: s, passi } = memoria.bozza, scelte = M.seguenti(passi, s), ora = passi.length ? M.ELEMENTO[passi.at(-1).id].uscita : s;
    const r = M.ripetibile(passi), tocca = (i, coppie) => coppie.map(([v, t]) => premi('statoBozza', i + v, t, s[i] === v));
    return ['Costruisci', passi.length ? `${quanti(M.lunghezza(memoria.bozza))}, ora sei su ${ora}` : 'Un elemento alla volta', `
      ${bandiera()}${passi.length ? `<ol class="bozza">${passi.map((p, i) => `<li class="${M.ELEMENTO[p.id].ingresso[0]}"><b>${M.numeri(passi)[i]}</b>${nome(M.ELEMENTO[p.id])}</li>`).join('')}</ol>
        <div class="azioni">${testo('togliUltimo', 'Togli ultimo')}${testo('vediBozza', 'Disegno')}${testo('ricomincia', 'Ricomincia')}</div>
        ${r ? `<p class="nota">${r === 'ciclo' ? 'Finisce come comincia: puoi ripeterla in ciclo.' : 'Finisce sul piede opposto: puoi ripeterla speculare.'}</p>` : ''}`
      : `${inRiga('Piede', tocca(0, [['L', 'Sinistro'], ['R', 'Destro']]))}${inRiga('Direzione', tocca(2, [['F', 'Avanti'], ['B', 'Indietro']]))}${inRiga('Filo', tocca(3, [['O', 'Esterno'], ['I', 'Interno']]))}`}
      <h2>${passi.length ? 'E poi?' : 'Primo elemento'}</h2>
      ${scelte.length ? `<div class="elenco">${passi.length + 3 <= M.LUNGHEZZA_MAX ? riga('aggiungiCluster', '', 'Cluster', 'Tre turni difficili a caso, su questo piede', '+') : ''}${scelte.map(e => e.variante ? (e.variante === M.FAMIGLIA[e.famiglia].varianti[0].id ? conVarianti(scelte.filter(x => x.famiglia === e.famiglia)) : '') : riga('aggiungi', e.id, `${simbolo(e.famiglia)}${nome(e)}<br>${stati(e)}`, '', `<span class="livello">${e.livello}</span>`)).join('')}</div>` : `<p class="vuoto">Hai raggiunto ${M.LUNGHEZZA_MAX} elementi, il massimo.</p>`}
      ${passi.length > 1 ? '<div class="lancio"><button class="principale" data-a="usaBozza">Usa questa sequenza</button></div>' : ''}`];
  },

  statistiche() {
    const t = riassumi(memoria.diario, periodo === 'mese' ? Date.now() - 30 * 864e5 : 0);
    const barra = (nomeBarra, n, massimo, classe = '') => `<div class="barra-dato ${classe}"><span>${nomeBarra}</span><i style="--q:${n / massimo}"></i><b>${n}</b></div>`;
    const barre = righe => { const m = Math.max(1, ...righe.map(r => r[1])); return `<div class="dati">${righe.map(([x, n, c]) => barra(x, n, m, c)).join('')}</div>`; };
    const filtri = memoria.diario.length ? inRiga('Periodo', [premi('periodo', 'mese', '30 giorni', periodo === 'mese'), premi('periodo', 'sempre', 'Sempre', periodo === 'sempre')]) : '';
    if (!t.prove) return ['Statistiche', 'Solo le sequenze che hai votato', `${filtri}<p class="vuoto">${memoria.diario.length ? 'Nessuna prova negli ultimi 30 giorni.' : 'Ancora nessun voto. Dopo aver provato una sequenza, tocca com’è andata: lo trovi sotto la sequenza e alla fine della modalità pista.'}</p>`];
    const q = k => Math.round(100 * t.piede[k] / t.elementi);
    return ['Statistiche', 'Solo le sequenze che hai votato', `${filtri}
      <div class="numeri"><p><b>${t.prove}</b>${t.prove === 1 ? 'prova' : 'prove'}</p><p><b>${t.elementi}</b>${t.elementi === 1 ? 'elemento' : 'elementi'}</p></div>
      <h2>Piede d’ingresso<small>${q('L') === q('R') ? 'lavorano allo stesso modo' : `il ${q('L') > q('R') ? 'sinistro' : 'destro'} lavora di più, ${Math.max(q('L'), q('R'))}%`}</small></h2>${barre([['Sinistro', t.piede.L, 'L'], ['Destro', t.piede.R, 'R']])}
      <h2>Direzione e filo d’ingresso</h2>${barre([['Avanti esterno', t.filo.FO], ['Avanti interno', t.filo.FI], ['Indietro esterno', t.filo.BO], ['Indietro interno', t.filo.BI]])}
      <h2>Elementi</h2>${barre(t.famiglie.map(([f, n]) => [nomeFamiglia(f), n])).replace('"dati"', '"dati doppi"')}
      ${t.mai.length ? `<h2>Mai provati</h2><p class="vuoto">${t.mai.map(nomeFamiglia).join(', ')}</p>` : ''}
      <h2>Com’è andata</h2><div class="numeri tre">${Object.entries(ESITI).map(([k, x]) => `<p><b>${t.esiti[k]}</b>${x.toLowerCase()}</p>`).join('')}</div>`];
  },

  schede() {
    return ['Schede', 'Come si riconoscono e gli errori più comuni', `<div class="elenco fitto">${M.FAMIGLIE.map(f => {
      const livelli = [...new Set(M.CATALOGO.filter(e => e.famiglia === f.id).map(e => e.livello))].sort((a, b) => 'FMD'.indexOf(a) - 'FMD'.indexOf(b));
      return riga('scheda', `${f.id}:${f.varianti?.[0].id ?? ''}:L-FO`, simbolo(f.id) + f[lingua()], '', `<em>${livelli.map(l => LIVELLI[l]).join(', ')}${M.CATALOGO.some(e => e.famiglia === f.id && memoria.livelli[e.id]) ? ' ✎' : ''}</em> ›`);
    }).join('')}</div>`];
  },

  impostazioni() {
    const i = memoria.impostazioni;
    return ['Impostazioni', 'Preferenze locali', `
      ${riga('benvenuto', '', 'Vedi tutorial', 'Sigle, disegno e modalità pista in tre schermate', '›')}
      ${inRiga('Nomi', [premi('lingua', 'it', 'Italiano', i.lingua === 'it'), premi('lingua', 'isu', 'Ufficiale ISU', i.lingua === 'isu')])}
      <p class="nota">Esempio: ${nomeFamiglia('bracket')}, ${nomeFamiglia('rocker')}, ${nomeFamiglia('loop')}</p>
      ${inRiga('Sigle', [premi('formato', 'compatto', 'Compatto', i.formato === 'compatto'), premi('formato', 'esteso', 'Esteso', i.formato === 'esteso')])}
      ${inRiga('Tema', [premi('tema', 'auto', 'Automatico', i.tema === 'auto'), premi('tema', 'chiaro', 'Chiaro', i.tema === 'chiaro'), premi('tema', 'notte', 'Notte', i.tema === 'notte')])}
      ${inRiga('Grafica', [premi('grafica', 'completa', 'Completa', i.grafica !== 'semplice'), premi('grafica', 'semplice', 'Semplice', i.grafica === 'semplice')])}<p class="nota">Semplice: senza effetti né fantasmino, più leggera per batteria e telefoni lenti.</p>
      ${inRiga('Fantasmino', [premi('mascotte', 'si', 'Sì', i.mascotte !== 'no'), premi('mascotte', 'no', 'No', i.mascotte === 'no')])}
      ${inRiga('Piede debole', [premi('debole', 'L', 'Sinistro', i.debole === 'L'), premi('debole', 'R', 'Destro', i.debole === 'R')])}
      ${Object.keys(memoria.livelli).length ? riga('livelliOriginali', '', 'Torna alle difficoltà originali', `Ne hai cambiate ${Object.keys(memoria.livelli).length} nelle schede`, '↺') : ''}
      <p class="nota">Cronologia: restano le ultime ${MAX_STORICO} sequenze, più le preferite e quelle salvate con un nome.</p>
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
  azzeraVista();
  if (guida && guida.svg !== svg) rimostra(guida.svg);
  guida = { svg, i };
  const ids = svg.dataset.passi.split(','), e = M.ELEMENTO[ids[i]];
  const numeri = [...svg.querySelectorAll('.cifra')].map(t => t.textContent), posto = numeri[i];
  const seguente = [...vista.querySelectorAll('.disegno')].at(1);
  const ultimo = i === ids.length - 1, altra = ultimo && seguente && seguente !== svg;
  pannello.innerHTML = `<div class="testata"><h2>${simbolo(e.famiglia)}${nome(e)}</h2>${tastoVoce()}<button class="chiudi" data-a="fineGuida" aria-label="Chiudi">✕</button></div>
    <div class="riepilogo">${stati(e)}<span>${posto === '+' ? 'Collegamento' : `Elemento ${posto} di ${new Set(numeri.filter(n => n !== '+').map(n => parseInt(n))).size}`}</span></div>
    ${fatti(e)}<p>${M.dati(e).nota}</p>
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
new ResizeObserver(([x]) => { document.documentElement.style.setProperty('--barra', `${x.target.offsetHeight}px`); stringi(); }).observe($('.barra'), { box: 'border-box' }); // anche quando cresce solo il margine: Android comunica il foro della fotocamera dopo l'avvio

// L'indirizzo è #vista oppure #storico/cartella: così il tasto indietro del telefono risale di una cartella.
const posizione = () => location.hash.slice(1);
addEventListener('resize', () => { if (!foglio.open) stringi(); }); // con un foglio aperto è la tastiera
const vistaAttuale = () => { const v = posizione().split('/')[0]; return VISTE[v] ? v : 'genera'; };
function disegna() {
  azzeraVista(); completa(); chiudiGuida();
  const quale = vistaAttuale(), [titolo, sotto, corpo] = VISTE[quale]();
  $('#titolo').textContent = titolo;
  $('#sottotitolo').textContent = sotto; $('#titolo').dataset.sotto = sotto;
  // Dopo il ridisegno il fuoco torna sullo stesso controllo.
  const f = document.activeElement?.dataset?.a ? { ...document.activeElement.dataset } : null;
  document.body.dataset.vista = quale;
  applicaTema();
  vista.innerHTML = corpo;
  if (quale === 'risultato') {
    intero();
    appenaGenerata = false;
    if (memoria.impostazioni.voce) preparaVoce();
    const svg = vista.querySelector('.disegno');
    if (svg && !modifica && !bloccati && !inPista && !semplice() && !giaViste.has(svg.dataset.passi)) {
      giaViste.add(svg.dataset.passi);
      requestAnimationFrame(() => svg.isConnected && disegnaTutto(svg)); // dopo lo scorrimento in cima
    }
  }
  if (f && !foglio.open) vista.querySelector(`[data-a="${f.a}"][data-v="${f.v ?? ''}"]`)?.focus({ preventScroll: true });
  for (const a of document.querySelectorAll('header a')) a.hidden = a.hash === '#' + quale || (a.hash === '#statistiche' && quale !== 'storico');
  document.body.classList.toggle('in-cartella', quale === 'storico' && !!cartella(posizione().split('/')[1]));
  $('#indietro').hidden = quale === 'genera';
  if (quale === 'genera') elementoDelGiorno();
  stringi();
}
// Nella fascia in alto del generatore: un elemento al giorno, tra quelli provati meno di recente. Un tocco apre la sua scheda.
function elementoDelGiorno() {
  const data = new Date().toDateString(), fascia = $('#traccia');
  if (memoria.giorno?.data !== data || !M.FAMIGLIE.some(f => f.id === memoria.giorno.famiglia)) { memoria.giorno = { data, famiglia: delGiorno(memoria.diario, memoria.giorno?.famiglia) }; conserva(); }
  const f = memoria.giorno.famiglia, tutti = Object.values(M.ELEMENTO).filter(e => e.famiglia === f), e = tutti.find(e => e.ingresso === 'L-FO') ?? tutti[0], chiave = `${f}:${e.variante ?? ''}:${e.ingresso}`;
  if (fascia.dataset.v === chiave && fascia.dataset.nome === nomeFamiglia(f)) return;
  fascia.dataset.v = chiave; fascia.dataset.nome = nomeFamiglia(f);
  fascia.setAttribute('aria-label', `Elemento del giorno: ${nomeFamiglia(f)}. Apri la scheda`);
  fascia.innerHTML = `<span><small>Elemento del giorno</small><strong>${nomeFamiglia(f)}</strong></span>${coricata([{ id: e.id }])}${segno('M9 6l6 6-6 6')}`;
}
// Una schermata poco più alta dello schermo si stringe per starci tutta, invece di scorrere di qualche punto: prima gli spazi, poi fino al 7% della misura.
function stringi() {
  vista.classList.remove('stretta'); vista.style.zoom = '';
  const troppo = () => document.documentElement.scrollHeight - innerHeight;
  if (vistaAttuale() === 'risultato' || troppo() <= 0) return;
  vista.classList.add('stretta');
  const alta = vista.offsetHeight, k = Math.floor((1 - troppo() / alta) * 1000) / 1000;
  for (let z = k; z < 1 && z >= .93 && troppo() > 0; z -= .005) vista.style.zoom = z;
  if (troppo() > 0) { vista.classList.remove('stretta'); vista.style.zoom = ''; }
}
// Un disegno poco più alto dello schermo si rimpicciolisce per starci tutto; uno lungo resta leggibile e si scorre.
function intero() {
  const [svg, altro] = vista.querySelectorAll('.disegno'), base = vista.querySelector('.fissi, .lancio');
  if (!svg || altro) return;
  const r = svg.getBoundingClientRect(), troppo = document.documentElement.scrollHeight - innerHeight, k = (r.height - troppo) / r.height;
  if (base && troppo > 0 && k >= .8) svg.style.width = `${Math.floor(r.width * k)}px`;
}
function vai(dove) {
  if ((posizione() || 'genera') === dove) { disegna(); scrollTo(0, 0); } else location.hash = dove;
}
// Se la pagina di prima è proprio quella, ci si torna davvero: altrimenti il tasto indietro del telefono rifarebbe avanti e indietro.
function torna(dove) {
  const prima = globalThis.navigation?.entries()[navigation.currentEntry.index - 1];
  if (prima && (new URL(prima.url).hash.slice(1) || 'genera') === dove) history.back(); else vai(dove);
}
// Da dove si è arrivati, per il pulsante Indietro.
const origine = { storico: 'genera', risultato: 'genera', impostazioni: 'genera', costruisci: 'genera', statistiche: 'storico', schede: 'genera' };
let precedente = vistaAttuale(), daDove = posizione();
addEventListener('hashchange', () => {
  const ora = vistaAttuale();
  if (ora === 'impostazioni') origine.impostazioni = precedente;
  if (ora === 'statistiche' && precedente === 'storico') origine.statistiche = daDove;
  if (!['genera', 'costruisci', 'schede', 'risultato'].includes(ora)) destinazione = inCorso = null;
  if (ora === 'risultato' && !inCorso && ['genera', 'storico'].includes(precedente)) origine.risultato = precedente === 'storico' ? daDove : precedente;
  precedente = ora; daDove = posizione();
  chiudi(); if (pista.open) pista.close();
  modifica = false; bloccati = null; errore = null; correggi = null; togliAvviso();
  disegna(); scrollTo(0, 0); comparse.pagina();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !semplice()) vista.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 240, easing: 'ease-out' });
  $('#titolo').focus({ preventScroll: true });
});

// ---- Fogli ----------------------------------------------------------------------------

const foglioPartenza = () => `${testata('Elemento di partenza')}<div class="elenco fitto scorre">
  ${riga('partenza', '', 'Qualsiasi elemento', '', '', !memoria.opzioni.partenza)}
  ${M.FAMIGLIE.map(f => riga('partenza', f.id, simbolo(f.id) + f[lingua()], '', '', memoria.opzioni.partenza === f.id)).join('')}</div>`;

const foglioAvanzate = () => {
  const o = memoria.opzioni;
  const varianti = f => (f === 'twizzle' ? gruppo : inRiga)(f === 'twizzle' ? 'Giri del twizzle' : nomeFamiglia(f), M.FAMIGLIA[f].varianti.map(v => premi('variante', `${f}:${v.id}`, f === 'twizzle' ? giriCorti(v) : v[lingua()], o.varianti[f].includes(v.id))));
  return `<h2 id="foglio-titolo">Opzioni avanzate</h2>
    ${inRiga('Stile', [premi('stile', 'libera', 'Libero', o.stile === 'libera'), premi('stile', 'step', 'Step sequence', o.stile === 'step')])}
    ${o.stile === 'step' ? '<p class="nota">Più turni difficili, piedi e sensi di rotazione equilibrati. Per allenamento: non è una step sequence conforme ISU.</p>' : ''}
    ${inRiga('Collegamenti', [premi('collegamenti', '', 'No', !o.collegamenti), premi('collegamenti', '1', 'Fino a 2 passi', o.collegamenti)])}
    ${varianti('mohawk')}${varianti('choctaw')}${varianti('twizzle')}
    <fieldset><legend>Elementi ammessi (tocca per escludere)</legend><div class="scelte fitte">
    ${M.FAMIGLIE.map(f => premi('escludi', f.id, f[lingua()], !o.escluse.includes(f.id))).join('')}</div></fieldset>
    <div class="azioni">${testo('chiudi', 'Fatto', '', true)}</div>`;
};

const foglioDettaglio = (id, posizione, passi, i) => () => {
  const e = M.ELEMENTO[id];
  return `${testata(simbolo(e.famiglia) + nome(e), e)}${passi ? `<div class="zoom" data-i="${i}">${tela(passi, '', false)}</div>` : ''}
    ${schema(e)}<p class="in-breve">${M.dati(e).nota}</p>${passi && M.provvisoria(e) ? '<p class="nota">La forma di questa traccia è provvisoria.</p>' : ''}
    <div class="azioni">${testo('scheda', 'Scheda completa', `${e.famiglia}:${e.variante ?? ''}:${e.ingresso}`)}${posizione === undefined ? '' : testo('sostituisci', 'Sostituisci', posizione, true)}</div>`;
};

let ambito = 'uno'; // a quali elementi si applica un cambio di difficoltà: 'uno' | 'partenze' | 'famiglia'
// Scheda di una famiglia: disegno, spiegazione ed errori. Si sceglie da quale filo partire.
function apriScheda(f, variante, s) {
  const tutte = Object.values(M.ELEMENTO).filter(e => e.famiglia === f), fam = M.FAMIGLIA[f], t = scheda(f);
  const e = tutte.find(e => (e.variante ?? '') === variante && e.ingresso === s) ?? tutte.find(e => (e.variante ?? '') === variante) ?? tutte[0];
  const va = e.variante ?? '', altra = fam[lingua() === 'it' ? 'isu' : 'it'];
  const y = foglio.open && contenutoFoglio?.scheda === f ? foglio.scrollTop : 0;
  const gruppi = [['uno', `Solo ${e.ingresso}`, [e]], ['partenze', 'Ogni partenza', tutte.filter(x => x.variante === e.variante)], ...fam.varianti ? [['famiglia', 'Ogni variante', tutte]] : []];
  const scelto = gruppi.find(g => g[0] === ambito) ?? gruppi[0], cambiati = scelto[2].filter(x => x.livello !== M.livelloOriginale(x.id)), base = M.livelloOriginale(e.id);
  const contenuto = () => `${testata(simbolo(f) + nomeFamiglia(f), e)}
    ${altra === nomeFamiglia(f) ? '' : `<p class="nota">${lingua() === 'it' ? 'Nome ISU' : 'In italiano'}: ${altra}</p>`}
    <div class="zoom" data-i="0">${tela([{ id: e.id }], '', false)}</div>
    <h3>Da quale filo parti</h3><div class="partenze">${M.STATI.map(x => `<button data-a="scheda" data-v="${f}:${va}:${x}" aria-pressed="${x === e.ingresso}" ${tutte.some(y => y.ingresso === x) ? '' : 'disabled'}>${stato(x)}</button>`).join('')}</div>
    ${fam.varianti ? gruppo(f === 'twizzle' ? 'Giri' : 'Variante', fam.varianti.map(v => premi('scheda', `${f}:${v.id}:${e.ingresso}`, f === 'twizzle' ? giriCorti(v) : v[lingua()], v.id === va))) : ''}
    <h3>La tua difficoltà</h3>${gruppo('Difficoltà', Object.entries(LIVELLI).map(([k, x]) => premi('cambiaLivello', `${e.id}:${k}`, x, e.livello === k)), 'segmenti', 'senza-titolo')}
    ${gruppo('Vale per', gruppi.map(([k, x]) => premi('ambito', `${e.id}:${k}`, x, k === scelto[0])))}
    <p class="nota">${e.livello === base ? 'È la difficoltà originale.' : `L’originale è ${LIVELLI[base]}.`} La usano il generatore, i filtri e “Più facile / Più difficile”.</p>
    ${cambiati.length ? `<button class="testo torna" data-a="cambiaLivello" data-v="${e.id}:">Torna all’originale${scelto[2].length > 1 ? ` (${scelto[1].toLowerCase()})` : ''}</button>` : ''}
    <h3>In breve</h3>${schema(e)}<p class="in-breve">${t.come}</p>
    <h3>Errori più comuni</h3><ul class="errori">${t.errori.map(x => `<li>${x}</li>`).join('')}</ul>${t.nota ? `<p class="nota">${t.nota}</p>` : ''}
    <p class="nota">Fonti: ${t.fonti.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join('; ')}. Traduzione nostra.</p>
    <div class="azioni">${testo('chiudi', 'Chiudi', '', true)}</div>`;
  contenuto.elementi = scelto[2];
  contenuto.scheda = f;
  apriFoglio(contenuto);
  foglio.scrollTop = y;
  primoPiano(foglio.querySelector('.zoom svg'), 0);
}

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
    ${M.inserisciCluster(v.passi, i, v.opzioni?.escluse) ? `<div class="elenco in-cluster">${riga('mettiCluster', i, v.passi[i].cluster ? 'Un altro cluster' : 'Un cluster', v.passi[i].cluster ? 'Cambia tutti e tre i turni' : 'Tre turni difficili di fila al posto di questo elemento', '+')}</div>` : ''}
    <h3>Compatibili</h3><div class="elenco">${pulite.map(voce).join('') || '<p class="vuoto">Nessuna alternativa lascia intatto il resto.</p>'}</div>
    ${altre.length ? `<h3>Cambiano il resto (chiede conferma)</h3><div class="elenco">${altre.map(voce).join('')}</div>` : ''}
    <div class="azioni">${testo('chiudi', 'Annulla')}</div>`;
};

const foglioConferma = (i, a) => () => `<h2 id="foglio-titolo">Confermi la sostituzione?</h2>
  <p>${nome(M.ELEMENTO[a.id])}: ${conseguenza(a)}.</p>
  <div class="azioni">${testo('sostituisci', 'Indietro', i)}${testo('conferma', 'Conferma', `${i}:${a.id}`, true)}</div>`;

// Scelta di una cartella: l'albero si apre un ramo alla volta. dove: quella scelta ('' = Salvate); senza: la cartella che si sta spostando.
let scegli = null; // { dove, senza, aperti, nuova }
const iniziaScelta = (dove, senza) => { scegli = { dove: cartella(dove)?.id ?? '', senza, aperti: new Set(percorso(dove).map(c => c.id)), nuova: false }; };
function albero() {
  const figli = id => dentroA(id).filter(c => c.id !== scegli.senza);
  const nuova = livello => scegli.nuova ? `<div class="ramo nuovo" style="--l:${livello - 1}"><span class="punta"></span>${segno(SEGNI.nuova)}<input type="text" id="nuova-cartella" maxlength="40" autocomplete="off" placeholder="Nome della cartella" aria-label="Nome della nuova cartella"><button type="button" class="crea" data-a="creaQui">Crea</button></div>` : '';
  const ramo = (c, livello) => {
    const sotto = figli(c.id), aperto = !c.id || scegli.aperti.has(c.id), scelto = scegli.dove === c.id;
    return `<div class="ramo" style="--l:${Math.max(0, livello - 1)}">${c.id && sotto.length ? `<button type="button" class="punta" data-a="apriRamo" data-v="${c.id}" aria-expanded="${aperto}" aria-label="${aperto ? 'Chiudi' : 'Apri'} ${esc(c.nome)}">${segno('M9 6l6 6-6 6')}</button>` : c.id ? '<span class="punta"></span>' : ''}
      <button type="button" class="nome" data-a="scegliRamo" data-v="${c.id}" aria-pressed="${scelto}">${segno(c.id ? CARTELLA : SEGNI.salva)}<span>${esc(c.nome)}</span>${scelto ? segno('M5 12.500l4.500 4.500L19 7.500') : ''}</button></div>${scelto ? nuova(livello + 1) : ''}${aperto ? sotto.map(x => ramo(x, livello + 1)).join('') : ''}`;
  };
  return `<div class="albero" role="group" aria-label="Cartella"><div class="rami">${ramo({ id: '', nome: 'Salvate' }, 0)}</div>
    ${scegli.nuova ? '' : `<button type="button" class="aggiungi" data-a="nuovaQui">${segno(SEGNI.nuova)}<span>Nuova cartella${scegli.dove ? ` in “${esc(cartella(scegli.dove).nome)}”` : ''}</span></button>`}</div>`;
}
// Si ridisegna solo l'albero: il nome che si sta scrivendo resta.
function ridisegnaAlbero() {
  const vecchio = foglio.querySelector('.albero'), y = vecchio.querySelector('.rami').scrollTop;
  vecchio.outerHTML = albero();
  foglio.querySelector('.rami').scrollTop = y;
}
/** Crea la cartella che si sta scrivendo nell'albero, se c'è, e la sceglie. */
function creaQui() {
  const nome = $('#nuova-cartella')?.value.trim();
  if (nome) { if (scegli.dove) scegli.aperti.add(scegli.dove); scegli.dove = creaCartella(nome, scegli.dove); }
  scegli.nuova = false;
}
const foglioNome = (v, titolo) => () => `<h2 id="foglio-titolo">${titolo}</h2>
  <form data-v="${v.id}"><label for="nome">Nome</label><input type="text" id="nome" maxlength="60" autocomplete="off" value="${esc(titoloDi(v))}">${titolo === 'Salva sequenza' ? `<p class="etichetta">Dove</p>${albero()}` : ''}
  <div class="azioni"><button type="button" class="testo" data-a="chiudi">Annulla</button><button class="testo forte">Salva</button></div></form>`;

// Nuova cartella, oppure nuovo nome per una che c'è già. 
const foglioCartella = c => () => `<h2 id="foglio-titolo">${c ? 'Rinomina cartella' : 'Nuova cartella'}</h2>${!c && cartella(posizione().split('/')[1]) ? `<p class="nota">Dentro “${esc(cartella(posizione().split('/')[1]).nome)}”</p>` : ''}
  <form data-cartella="${c?.id ?? ''}"><label for="nome">Nome</label><input type="text" id="nome" maxlength="40" autocomplete="off" value="${esc(c?.nome ?? '')}">
  <div class="azioni"><button type="button" class="testo" data-a="chiudi">Annulla</button><button class="testo forte">${c ? 'Salva' : 'Crea'}</button></div></form>`;
// Che cosa si sposta: una sequenza o una cartella (mai dentro sé stessa).
const foglioSposta = id => () => `${testata('Sposta in…')}${albero()}
  <div class="azioni">${testo('chiudi', 'Annulla')}${testo('sposta', 'Sposta qui', id, true)}</div>`;
const voce = (k, t) => `<span class="voce-menu">${segno(SEGNI[k])}${t}</span>`;
const foglioMenuCartella = c => () => `${testata(esc(c.nome))}<div class="elenco">${riga('rinominaCartella', c.id, voce('nome', 'Rinomina'))}${riga('scegliCartella', c.id, voce('sposta', 'Sposta'))}${riga('eliminaCartella', c.id, voce('elimina', 'Elimina la cartella'), `Il contenuto passa in “${esc(cartella(c.dentro)?.nome ?? 'Salvate')}”`)}</div>`;

const piastra = (a, t, sotto = '', v = '') => `<button data-a="${a}" data-v="${v}">${icona(a)}<span>${t}${sotto && `<small>${sotto}</small>`}</span></button>`;
const foglioAltro = v => () => `${testata('Strumenti')}
  <div class="gradi"><button data-a="difficolta" data-v="-1">− Più facile</button><button data-a="difficolta" data-v="1">+ Più difficile</button></div>
  <div class="piastre grandi">${piastra('modifica', 'Modifica', 'Sostituisci un elemento')}${piastra('blocca', 'Blocca e rigenera', 'Tieni quelli che ti piacciono')}</div>
  <div class="piastre">${piastra('specchia', 'Specchio')}${piastra('salva', memoria.salvate.includes(v) ? 'Rinomina' : 'Salva', '', v.id)}${piastra('condividi', 'Condividi')}</div>`;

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
  () => `<h2 id="foglio-titolo">E in pista?</h2><p>Tocca “In pista”: vedi un elemento alla volta, a tutto schermo e con lo schermo sempre acceso.</p>
    <p>Una voce dice nome e fili, così non devi guardare il telefono. Si spegne con l’altoparlante.</p><p>Per cominciare va bene un preset, per esempio “Riscaldamento”.</p>`,
];
const foglioBenvenuto = i => () => `<p class="scheda">${i + 1} di ${BENVENUTO.length}</p>${BENVENUTO[i]()}
  <div class="azioni">${i ? testo('benvenuto', 'Indietro', i - 1) : testo('chiudi', 'Salta')}${i < BENVENUTO.length - 1 ? testo('benvenuto', 'Avanti', i + 1, true) : testo('chiudi', 'Comincia', '', true)}</div>`;

const foglioMenu = v => () => `${testata(esc(titoloDi(v)))}<div class="elenco">
  ${riga('apri', v.id, voce('apri', 'Apri'))}${riga('rinomina', v.id, voce('nome', 'Rinomina'))}
  ${memoria.salvate.includes(v) ? riga('scegliCartella', v.id, voce('sposta', 'Sposta'), cartellaDi(v) ? `Ora in ${esc(percorso(v.cartella).map(c => c.nome).join(' › '))}` : 'In una cartella') : riga('salva', v.id, voce('salva', 'Salva con un nome'))}${riga('chiediElimina', v.id, voce('elimina', 'Elimina'))}</div>`;

const foglioElimina = v => () => `<h2 id="foglio-titolo">Eliminare “${esc(titoloDi(v))}”?</h2>
  <div class="azioni">${testo('chiudi', 'Annulla')}${testo('elimina', 'Elimina', v.id, true)}</div>`;

// ---- Annulla: dopo una modifica, per qualche secondo ---------------------------------------

const avviso = $('#avviso');
const fotografa = () => structuredClone({ cartelle: memoria.cartelle, livelli: memoria.livelli, diario: memoria.diario, storico: memoria.storico, salvate: memoria.salvate, corrente: memoria.corrente });
let ripristina = null, scadenza;
function offriAnnulla(frase, prima) {
  ripristina = prima;
  mostraAvviso(`<span>${frase}</span><button data-a="annulla">Annulla</button>`);
}
function dici(frase) { ripristina = null; mostraAvviso(`<span>${frase}</span>`); }
function mostraAvviso(contenuto) {
  avviso.innerHTML = contenuto;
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

// ---- Ora e batteria: a schermo intero la barra di Android non c'è, le mostra l'app ai lati del foro ----
let carica = null;
function telefono() {
  const ora = new Date().toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' }), n = carica && Math.round(carica.level * 100);
  return `<span>${ora}</span>${carica ? `<span class="${carica.charging ? 'in-carica' : n <= 15 ? 'scarica' : ''}">${n}%<svg viewBox="0 0 26 13"><rect x=".75" y=".75" width="21.500" height="11.500" rx="3.500"/><rect class="riempimento" x="2.800" y="2.800" width="${(17.4 * Math.max(.08, carica.level)).toFixed(1)}" height="7.400" rx="1.800"/><path d="M24.200 4.300v4.400"/></svg></span>` : ''}`;
}
const aggiornaTelefono = () => { const t = telefono(); for (const e of document.querySelectorAll('.telefono')) if (e.innerHTML !== t) e.innerHTML = t; };
(function ogniMinuto() { aggiornaTelefono(); setTimeout(ogniMinuto, 60_050 - Date.now() % 60_000); })();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && vistaAttuale() === 'genera') elementoDelGiorno(); });
document.addEventListener('visibilitychange', aggiornaTelefono); // in secondo piano i minuti non scattano
navigator.getBattery?.().then(b => { carica = b; aggiornaTelefono(); for (const e of ['levelchange', 'chargingchange']) b.addEventListener(e, aggiornaTelefono); }).catch(() => {});

// ---- Modalità pista: disegno a tutto schermo, schermo acceso --------------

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
  pista.innerHTML = `<div class="cima"><div class="telefono" aria-hidden="true">${telefono()}</div>${tastoVoce()}<div class="avanzamento" aria-hidden="true">${inPista.passi.map(() => '<i></i>').join('')}</div><button data-a="esciPista" aria-label="Esci dalla modalità pista">✕</button></div>
    <button class="campo" data-a="ripetiPista" aria-label="Ripeti l’elemento">${tela(inPista.passi)}</button><div class="base"><div aria-live="polite"></div></div>`;
  if (!pista.open) pista.showModal();
  tieniAcceso();
  passoPista(i);
}
// La riga in basso: un pulsante, che cosa si sta facendo, un altro pulsante.
function rigaPista(prima, testo, dopo = '') {
  const base = pista.querySelector('.base');
  base.querySelectorAll(':scope > button').forEach(b => b.remove());
  base.firstElementChild.innerHTML = testo;
  base.insertAdjacentHTML('afterbegin', prima); base.insertAdjacentHTML('beforeend', dopo);
  const { passi, i } = inPista;
  pista.querySelectorAll('.avanzamento i').forEach((x, k) => { x.className = k <= i ? M.ELEMENTO[passi[k].id].ingresso[0] : ''; });
}
const tondo = (a, v, d, t, forte = '') => `<button class="${forte}" data-a="${a}" data-v="${v}" aria-label="${t}">${segno(d)}</button>`;
const vibra = () => navigator.vibrate?.(15); // solo Android
function passoPista(i) {
  azzeraVista();
  inPista.i = i;
  pista.classList.toggle('finita', i === inPista.passi.length);
  if (i === inPista.passi.length) return finePista();
  const v = trova(memoria.corrente), svg = pista.querySelector('.disegno'), { passi, seconda } = inPista;
  const e = i < 0 ? null : M.ELEMENTO[passi[i].id], ultimo = i === passi.length - 1;
  const totale = M.quantiElementi(passi), posto = M.numeri(passi)[i];
  const scritta = (a, t, v = '') => `<button class="forte scritta" data-a="${a}" data-v="${v}">${t}</button>`;
  rigaPista(i < 0 ? tondo('specchia', '', TASTI.specchia, 'Specchio') : tondo('passoPista', i - 1, 'M15 5l-7 7 7 7', 'Indietro'),
    e ? `<h2>${nome(e)}</h2><p>${stati(e)}<span>${passi[i].collegamento ? 'collegamento' : `${posto} di ${totale}`}</span></p>`
      : `<h2>${seconda ? 'Altro piede' : esc(titoloDi(v))}</h2><p>${quanti(totale)}, dal basso</p>`,
    i < 0 ? scritta('passoPista', 'Inizia', 0) : !ultimo ? tondo('passoPista', i + 1, 'M9 5l7 7-7 7', 'Avanti', 'forte')
      : v.ripetibilita === 'opposto' && !seconda ? scritta('altraPista', 'Altro piede') : scritta('passoPista', 'Fine', i + 1));
  if (i < 0) { rimostra(svg); inquadra(svg, null, 500); } else { disegnaPasso(svg, i); parla(e); vibra(); }
}
function finePista() {
  zitta(); completa();
  const svg = pista.querySelector('.disegno');
  rimostra(svg); inquadra(svg, null, 500);
  rigaPista(tondo('daCapo', '', TASTI.rivedi, 'Rifalla da capo'), `<h2>Com’è andata?</h2><div class="segmenti">${Object.entries(ESITI).map(([k, t]) => `<button data-a="esito" data-v="${k}">${t}</button>`).join('')}</div>`);
}
pista.addEventListener('close', () => { inPista = null; zitta(); veglia?.release(); veglia = null; completa(); pista.innerHTML = ''; });

// ---- Azioni ------------------------------------------------------------------------------

const alterna = (lista, v) => lista.includes(v) ? lista.filter(x => x !== v) : [...lista, v];
const opzione = cambia => v => { cambia(memoria.opzioni, v); errore = null; conserva(); disegna(); if (foglio.open) ridisegnaFoglio(); };
const preferenza = campo => v => { memoria.impostazioni[campo] = v; conserva(); disegna(); };

function sostituisci(i, a) {
  const prima = fotografa();
  const { passi, ripetibilita } = a.sequenza;
  Object.assign(daCambiare(), { passi, ripetibilita });
  conserva(); chiudi(); disegna();
  offriAnnulla('Elemento sostituito', prima);
}
// Con quali regole cambiare una sequenza: quelle con cui è nata. Le più vecchie non le hanno conservate: si resta sulle difficoltà presenti.
function opzioniDi(v) {
  const presenti = [...new Set(v.passi.filter(p => !p.collegamento).map(p => M.ELEMENTO[p.id].livello))], o = v.opzioni;
  const livelli = o ? o.livelli.length ? [...new Set([...o.livelli, ...presenti])] : [] : v.manuale ? [] : presenti;
  return { ...o, livelli, tag: v.tag, focus: v.focus, stile: v.stile };
}
// La sequenza aperta, pronta da cambiare. Una salvata, preferita o già votata non si tocca: si lavora su una copia, che va nello storico.
function daCambiare() {
  const v = trova(memoria.corrente);
  if (v.id === inCorso && !v.preferita && !v.prove?.length) return v;
  if (!v.preferita && !v.prove?.length && !memoria.salvate.includes(v)) return v;
  const { prove, preferita, ...resto } = structuredClone(v);
  registra({ ...resto, id: nuovoId(), creata: Date.now(), nome: '', da: titoloDi(v) });
  return trova(memoria.corrente);
}
function cambiaPassi(passi, frase) {
  const prima = fotografa();
  daCambiare().passi = passi;
  conserva(); disegna(); offriAnnulla(frase, prima);
}
function registra(v) {
  let posti = MAX_STORICO; // le preferite non scadono e non occupano posti
  memoria.storico = [v, ...memoria.storico].filter(x => x.preferita || posti-- > 0);
  memoria.corrente = v.id;
}
/** Una sequenza appena creata: va in cronologia, oppure già salvata nella cartella da cui si è partiti. */
function aggiungi(v) {
  if (!cartella(destinazione)) return registra(v);
  const prima = fotografa(), vecchia = vistaAttuale() === 'risultato' && trova(inCorso), base = titoloDi(v);
  const sostituisce = vecchia && !vecchia.preferita && !vecchia.prove?.length; // "Nuova": quella scartata non resta nella cartella
  if (sostituisce) memoria.salvate = memoria.salvate.filter(x => x !== vecchia);
  const nomi = memoria.salvate.filter(x => x.cartella === destinazione).map(titoloDi);
  let nome = base; for (let n = 2; nomi.includes(nome); n++) nome = `${base} ${n}`;
  memoria.salvate.unshift({ ...v, nome, cartella: destinazione });
  memoria.corrente = inCorso = v.id; origine.risultato = dirigi(destinazione);
  return sostituisce ? prima : null;
}
/** Sposta una sequenza salvata o una cartella. dove: id della cartella, '' per il primo livello. */
function metti(id, dove) {
  const v = trova(id);
  if (v) v.cartella = dove || null; else cartella(id).dentro = dove || null;
}
/** L'id della cartella con questo nome in quel posto: se non c'è, la crea. */
function creaCartella(nome, dentro) {
  const uguale = dentroA(dentro).find(c => c.nome.toLowerCase() === nome.toLowerCase());
  if (uguale) return uguale.id;
  const c = { id: nuovoId(), nome, dentro: cartella(dentro)?.id ?? null };
  memoria.cartelle.push(c);
  return c.id;
}
function nuovoVoto(esito, seconda) {
  const s = trova(memoria.corrente), prima = fotografa(), ora = Date.now();
  s.prove = [...(s.prove ?? []), { quando: ora, esito }];
  const passi = [...s.passi, ...(seconda ? M.secondaPassata(s) : [])].map(p => p.id);
  memoria.diario = [...memoria.diario, { quando: ora, esito, passi }].slice(-MAX_DIARIO);
  correggi = null;
  conserva(); disegna(); offriAnnulla(`Voto salvato: ${ESITI[esito].toLowerCase()}`, prima); comparse.voto(esito);
}
const dirigi = id => cartella(id) ? `storico/${id}` : 'storico';
const scelta = v => { const [i, id] = v.split(':'); return [+i, M.alternative(trova(memoria.corrente), +i).find(a => a.id === id)]; };

const AZIONI = {
  haCapito(_, b) { b.parentNode.remove(); },
  annulla() { if (ripristina) Object.assign(memoria, ripristina); if (inCorso) inCorso = memoria.corrente; M.impostaLivelli(memoria.livelli); togliAvviso(); conserva(); disegna(); },
  altro: () => apriFoglio(foglioAltro(trova(memoria.corrente))),
  benvenuto: i => apriFoglio(foglioBenvenuto(+i)),
  debole: v => preferenza('debole')(v),
  scegliDebole(v) { memoria.impostazioni.debole = v; chiudi(); AZIONI.preset('debole'); },
  preset(id) {
    if (id === 'debole' && !memoria.impostazioni.debole) return apriFoglio(foglioDebole);
    memoria.preset = id; AZIONI.genera();
  },
  generaPiede(v) { memoria.opzioni.focus = v; AZIONI.generaMia(); }, // dal consiglio del fantasmino
  generaMia() { memoria.preset = null; AZIONI.genera(); },
  preferita(id) { const v = trova(id); v.preferita = !v.preferita; conserva(); disegna(); },
  sezione(v) { memoria.sezione = v; conserva(); vai('storico'); },
  filtraLivello(v) { filtro.livello = v; disegna(); },
  filtraPiede(v) { filtro.piede = v; disegna(); },
  togliFiltri() { filtro.livello = filtro.piede = ''; disegna(); },
  esito(v) { const { seconda } = inPista; pista.close(); nuovoVoto(v, seconda); },
  correggiVoto(id) { correggi = id; disegna(); },
  // Dalla pagina della sequenza: corregge il voto di oggi, se c'è, altrimenti ne dà uno nuovo.
  valuta(esito) {
    const s = trova(memoria.corrente), prima = fotografa();
    let oggi = votoDiOggi(s);
    // La stessa sequenza, cancellata e rifatta, oggi conta una volta sola: il voto aggiorna quello già dato.
    const gemella = !oggi && giaVotata(memoria.diario, [s.passi, [...s.passi, ...(s.ripetibilita === 'opposto' ? M.secondaPassata(s) : [])]].map(x => x.map(p => p.id)));
    if (!oggi && !gemella) return nuovoVoto(esito, s.ripetibilita === 'opposto'); // da ripetere sull'altro piede: vale per tutte e due le passate
    correggi = null;
    if (oggi?.esito === esito) return disegna();
    if (gemella) (s.prove ??= []).push(oggi = { quando: gemella.quando, esito: gemella.esito });
    const stesso = p => Math.abs(p.quando - oggi.quando) < 50; // le due ore potevano differire di qualche millisecondo
    const uguale = oggi.esito === esito;
    for (const p of [memoria.diario.findLast(stesso), ...[...memoria.storico, ...memoria.salvate].map(v => v.prove?.findLast(stesso))]) if (p) p.esito = esito;
    conserva(); disegna(); offriAnnulla(uguale ? 'Già votata oggi: conta una volta sola' : gemella ? `Già votata oggi: ora è ${ESITI[esito].toLowerCase()}` : `Voto corretto: ${ESITI[esito].toLowerCase()}`, prima);
  },
  vai, chiudi,
  lunghezza: opzione((o, v) => { o.lunghezza = Math.min(M.LUNGHEZZA_MAX, Math.max(M.LUNGHEZZA_MIN, o.lunghezza + +v)); }),
  focus: opzione((o, v) => { o.focus = v || null; }),
  tag: opzione((o, v) => { o.tag = alterna(o.tag, v); }),
  livello: opzione((o, v) => { o.livelli = v ? alterna(o.livelli, v) : []; if (o.livelli.length === 3) o.livelli = []; }),
  ripeti: opzione((o, v) => { o.ripetibilita = v; }),
  stile: opzione((o, v) => { o.stile = v; }),
  cluster: opzione((o, v) => { o.cluster = !!v; }),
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
  mascotte: preferenza('mascotte'),
  grafica: v => { memoria.impostazioni.grafica = v; conserva(); location.reload(); },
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
    const prima = fotografa(), v = daCambiare();
    v.passi = M.secondaPassata(v);
    if (v.focus) v.focus = v.focus === 'L' ? 'R' : 'L';
    conserva(); chiudi(); disegna();
    if (inPista) return apriPista();
    scrollTo(0, 0); offriAnnulla('Ora parte l’altro piede', prima);
  },
  indietro() { const c = cartella(posizione().split('/')[1]); torna(c ? dirigi(c.dentro) : origine[vistaAttuale()]); },
  entra: id => vai(dirigi(id)),
  rivedi() { azzeraVista(); chiudiGuida(); disegnaTutto(vista.querySelector('.disegno')); },
  guida: () => mostraPasso(vista.querySelector('.disegno'), 0),
  vaiPasso: i => mostraPasso(guida.svg, +i),
  altraPassata: () => mostraPasso(vista.querySelectorAll('.disegno')[1], 0),
  fineGuida: chiudiGuida,

  genera() {
    const scelto = PRESET[memoria.preset];
    const o = scelto ? { ...M.OPZIONI_BASE, ...scelto.opzioni, ...(memoria.preset === 'debole' && { focus: memoria.impostazioni.debole }) } : memoria.opzioni, r = scelto?.crea ? { ok: true, sequenza: scelto.crea() } : M.genera(o);
    if (!r.ok) {
      vai('genera');
      // Dopo l'eventuale cambio di vista, che azzera l'errore.
      setTimeout(() => { errore = r.errore; disegna(); $('.errore').scrollIntoView({ block: 'center' }); });
      return;
    }
    const v = { id: nuovoId(), creata: Date.now(), nome: '', preset: scelto ? memoria.preset : null, tag: o.tag, focus: o.focus, stile: o.stile, opzioni: { livelli: o.livelli, escluse: o.escluse, varianti: o.varianti }, ...r.sequenza };
    const prima = aggiungi(v);
    modifica = false; bloccati = null;
    conserva();
    appenaGenerata = true; // fa entrare i passi uno alla volta, solo questa volta
    vai('risultato');
    if (prima) offriAnnulla('Sostituita con una nuova', prima);
  },

  passo: i => bloccati ? AZIONI.ferma(+i) : modifica ? apriFoglio(foglioSostituisci(+i)) : apriDettaglio(trova(memoria.corrente).passi, +i, +i),
  dettaglio: (_, b) => apriDettaglio(M.secondaPassata(trova(memoria.corrente)), +b.dataset.i),
  modifica() { modifica = !modifica; bloccati = null; chiudi(); disegna(); },
  blocca() { bloccati = bloccati ? null : new Set(); modifica = false; chiudi(); disegna(); if (bloccati) scrollTo(0, 0); },
  ferma(i) { bloccati.has(i) ? bloccati.delete(i) : bloccati.add(i); disegna(); },
  rigenera() {
    const v = trova(memoria.corrente), passi = M.rigenera(v, bloccati, opzioniDi(v));
    if (!passi) return dici('Con questi elementi fermi non c’è un’altra combinazione. Sbloccane uno.');
    cambiaPassi(passi, 'Nuovi elementi');
  },
  difficolta(verso) {
    const v = trova(memoria.corrente), passi = M.cambiaDifficolta(v, +verso, opzioniDi(v));
    chiudi();
    if (!passi) return dici(+verso < 0 ? 'Più facile di così non si può, con la stessa lunghezza.' : 'Più difficile di così non si può, con la stessa lunghezza.');
    const n = passi.filter((p, i) => p.id !== v.passi[i].id).length;
    cambiaPassi(passi, `${+verso < 0 ? 'Più facile' : 'Più difficile'}: ${n === 1 ? 'cambiato 1 elemento' : `cambiati ${n} elementi`}`);
  },
  centra: () => azzeraVista(),
  statoBozza(v) { const s = [...memoria.bozza.stato]; s[+v[0]] = v[1]; memoria.bozza.stato = s.join(''); conserva(); disegna(); },
  aggiungi(id) { memoria.bozza.passi.push({ id }); conserva(); disegna(); scrollTo(0, 0); },
  aggiungiCluster() {
    const { passi, stato: s } = memoria.bozza, numero = Math.max(0, ...passi.map(p => p.cluster ?? 0)) + 1;
    passi.push(...M.creaCluster({ da: passi.length ? M.ELEMENTO[passi.at(-1).id].uscita : s, numero })); conserva(); disegna(); scrollTo(0, 0);
  },
  togliUltimo() { const { passi } = memoria.bozza, { cluster } = passi.pop(); while (cluster && passi.at(-1)?.cluster === cluster) passi.pop(); conserva(); disegna(); },
  ricomincia() { memoria.bozza.passi = []; conserva(); disegna(); scrollTo(0, 0); },
  vediBozza: () => apriFoglio(() => `<h2 id="foglio-titolo">La tua sequenza</h2><div class="zoom lungo">${tela(memoria.bozza.passi)}</div><div class="azioni">${testo('chiudi', 'Chiudi')}</div>`),
  usaBozza() {
    const passi = memoria.bozza.passi;
    aggiungi({ id: nuovoId(), creata: Date.now(), nome: '', manuale: true, preset: null, tag: [], focus: null, stile: 'libera', passi, ripetibilita: M.ripetibile(passi) ?? 'nessuna' });
    memoria.bozza.passi = [];
    conserva(); vai('risultato');
  },
  periodo(v) { periodo = v; disegna(); },
  ambito(v) { const [id, k] = v.split(':'), e = M.ELEMENTO[id]; ambito = k; apriScheda(e.famiglia, e.variante ?? '', e.ingresso); },
  cambiaLivello(v) { // senza livello: torna all'originale
    const [id, livello] = v.split(':'), e = M.ELEMENTO[id];
    for (const x of contenutoFoglio.elementi) if (livello && livello !== M.livelloOriginale(x.id)) memoria.livelli[x.id] = livello; else delete memoria.livelli[x.id];
    M.impostaLivelli(memoria.livelli); conserva(); disegna(); apriScheda(e.famiglia, e.variante ?? '', e.ingresso);
  },
  livelliOriginali() { const prima = fotografa(); memoria.livelli = {}; M.impostaLivelli(); conserva(); disegna(); offriAnnulla('Difficoltà originali', prima); },
  scheda(v) { const [f, variante, s] = v.split(':'); apriScheda(f, variante, s); },
  mettiCluster(i) { const v = trova(memoria.corrente); chiudi(); cambiaPassi(M.inserisciCluster(v.passi, +i, v.opzioni?.escluse), 'Cluster inserito'); },
  sostituisci: i => apriFoglio(foglioSostituisci(+i)),
  scegli(v) { const [i, a] = scelta(v); conseguenza(a) ? apriFoglio(foglioConferma(i, a)) : sostituisci(i, a); },
  conferma: v => sostituisci(...scelta(v)),

  apri(id) { memoria.corrente = id; modifica = false; bloccati = null; conserva(); chiudi(); vai('risultato'); },
  menuCartella: id => apriFoglio(foglioMenuCartella(cartella(id))),
  nuovaCartella() { apriFoglio(foglioCartella(null)); $('#nome').focus(); },
  nuovaSequenza(id) { destinazione = id; vai('genera'); },
  togliDestinazione() { destinazione = null; disegna(); },
  apriRamo(id) { scegli.aperti.has(id) ? scegli.aperti.delete(id) : scegli.aperti.add(id); ridisegnaAlbero(); },
  scegliRamo(id) { if (scegli.dove !== id) scegli.nuova = false; scegli.dove = id; if (id) scegli.aperti.add(id); ridisegnaAlbero(); },
  nuovaQui() { scegli.nuova = true; ridisegnaAlbero(); $('#nuova-cartella').focus(); $('#nuova-cartella').scrollIntoView({ block: 'nearest' }); },
  creaQui() { creaQui(); conserva(); disegna(); ridisegnaAlbero(); },
  rinominaCartella: id => { apriFoglio(foglioCartella(cartella(id))); },
  eliminaCartella(id) {
    const prima = fotografa(), { dentro } = cartella(id);
    for (const c of memoria.cartelle) if (c.dentro === id) c.dentro = dentro;
    for (const v of memoria.salvate) if (v.cartella === id) v.cartella = dentro;
    memoria.cartelle = memoria.cartelle.filter(c => c.id !== id);
    conserva(); chiudi(); disegna(); offriAnnulla('Cartella eliminata', prima);
  },
  scegliCartella(id) { iniziaScelta(trova(id)?.cartella ?? cartella(id)?.dentro, id); apriFoglio(foglioSposta(id)); },
  sposta(id) {
    const prima = fotografa();
    creaQui(); metti(id, scegli.dove); conserva(); chiudi(); disegna();
    offriAnnulla(`Spostata in “${esc(cartella(scegli.dove)?.nome ?? 'Salvate')}”`, prima);
  },
  menu: id => apriFoglio(foglioMenu(trova(id))),
  salva: id => { iniziaScelta(trova(id).cartella); apriFoglio(foglioNome(trova(id), memoria.salvate.includes(trova(id)) ? 'Rinomina' : 'Salva sequenza')); },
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
foglio.addEventListener('close', () => { daRinominare = null; if (foglio.querySelector('.centra')) azzeraVista(); });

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
  const { v: idSequenza, cartella: idCartella } = e.target.dataset, n = $('#nome').value.trim();
  if (!n) return $('#nome').focus();
  if (idCartella !== undefined) {
    if (idCartella) cartella(idCartella).nome = n;
    else creaCartella(n, posizione().split('/')[1]);
    conserva(); chiudi(); return disegna();
  }
  const v = trova(idSequenza);
  if (daRinominare || memoria.salvate.includes(v)) v.nome = n;
  else {
    const copia = { ...structuredClone(v), id: nuovoId(), nome: n };
    creaQui(); copia.cartella = scegli.dove || null;
    memoria.salvate.unshift(copia);
    if (memoria.corrente === v.id) memoria.corrente = copia.id;
    navigator.storage?.persist?.().catch(() => {}); // chiede al telefono di non cancellare i dati
  }
  conserva(); chiudi(); disegna();
});

// ---- Fantasmino ---------------------------------------------------------------------------

const comparse = avviaComparse({
  ricordo: memoria.mascotte, conserva,
  stato: () => ({
    accesa: memoria.impostazioni.mascotte !== 'no' && !semplice(), vista: vistaAttuale(), foglio: foglio.open, avviso: !avviso.hidden,
    occupata: foglio.open || pista.open || !!guida || modifica || !!bloccati || !!$('.muta') || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName),
    diario: memoria.diario, da: periodo === 'mese' ? Date.now() - 30 * 864e5 : 0, nomi: nomeFamiglia,
    sezione: memoria.sezione, cartella: vistaAttuale() === 'storico' ? cartella(posizione().split('/')[1])?.id : null,
  }),
});

disegna();
setTimeout(() => $('#traccia').classList.remove('nasce'), 2600); // si disegna una volta sola, all'apertura
setTimeout(() => comparse.saluta(), 2200); // dopo l'apertura; se c'è la guida iniziale saluta da lì
if (memoria.impostazioni.introduzione < INTRODUZIONE) setTimeout(() => { // dopo l'apertura
  if (foglio.open || pista.open) return; // si è già al lavoro: ci riprova al prossimo avvio
  memoria.impostazioni.introduzione = INTRODUZIONE; conserva();
  apriFoglio(foglioBenvenuto(0)); comparse.guida();
}, 1300);

// ---- Nuova versione: si scarica da sola, ma parte solo quando lo si chiede ------------------

let inAttesa = null;
function offriVersione(lavoratore) {
  inAttesa = lavoratore;
  if ($('.nuova')) return;
  const p = document.createElement('div');
  p.className = 'muta nuova'; p.setAttribute('role', 'status');
  p.innerHTML = '<span>C’è una nuova versione</span><button data-a="haCapito">Dopo</button><button data-a="aggiorna">Aggiorna</button>';
  document.body.append(p);
}
AZIONI.aggiorna = (_, b) => {
  b.disabled = true; b.textContent = 'Un attimo…';
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  inAttesa.postMessage('aggiorna');
};
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
  const pronta = () => { if (r.waiting && navigator.serviceWorker.controller) offriVersione(r.waiting); };
  pronta();
  r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', pronta));
  // L'app installata resta aperta per giorni: quando ci si torna, al massimo ogni mezz'ora, guarda se c'è altro.
  let ultima = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - ultima < 18e5) return;
    ultima = Date.now(); r.update().catch(() => {});
  });
}).catch(() => {});
