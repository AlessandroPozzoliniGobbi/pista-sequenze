// Legge gli elementi con la voce italiana del dispositivo (Web Speech). Non c'è niente di registrato: il timbro cambia da un dispositivo all'altro.
import { nome } from './motore/index.js';

const sintesi = globalThis.speechSynthesis;
// Come scrivere i nomi perché la voce italiana li dica bene. Sullo schermo restano quelli veri.
const DETTO = { Controtre: 'Controtré', Choctaw: 'Cioctó', '1 giro': 'un giro', '2 giri': 'due giri', '3 giri': 'tre giri', '4 giri': 'quattro giri' };
const piede = s => s[0] === 'L' ? 'piede sinistro' : 'piede destro';
const come = s => `${s[2] === 'F' ? 'avanti' : 'indietro'} ${s[3] === 'O' ? 'esterno' : 'interno'}`;

/** "Controtré. Piede sinistro, avanti esterno. Esci indietro esterno." */
export function frase({ ingresso: a, uscita: b, ...e }) {
  const n = Object.entries(DETTO).reduce((t, [scritto, detto]) => t.replace(scritto, detto), nome(e, 'it'));
  const esci = a[0] !== b[0] ? ` Esci ${piede(b)}, ${come(b)}.` : come(a) === come(b) ? '' : ` Esci ${come(b)}.`;
  return `${n}. P${piede(a).slice(1)}, ${come(a)}.${esci}`;
}

/** La voce italiana migliore: con la rete quella di Google, senza rete una installata sul dispositivo. */
export function scegli(voci, rete = true) {
  const it = voci.filter(v => /^it\b/i.test(v.lang.replace('_', '-')) && (rete || v.localService !== false));
  return it.find(v => /google/i.test(v.name)) ?? it.find(v => /^it.it/i.test(v.lang)) ?? it[0];
}

let corrente = null, attesa; // corrente: senza un riferimento Chrome può perdere gli eventi

/** Il browser carica l'elenco delle voci alla prima richiesta: meglio farla prima del tocco. */
export const preparaVoce = () => { sintesi?.getVoices(); };

export function zitta() {
  corrente = null; clearTimeout(attesa);
  if (sintesi?.speaking || sintesi?.pending) sintesi.cancel();
}

/** Pronuncia nome e fili dell'elemento. Se la voce non può partire chiama muta(motivo). */
export function parla(e, muta) {
  zitta();
  if (!sintesi) return muta('Questo browser non ha una voce. Apri l’app in Chrome.');
  const voci = sintesi.getVoices(), rete = navigator.onLine, v = scegli(voci, rete);
  if (voci.length && !v) {
    return muta(!rete && scegli(voci) ? 'Senza rete la voce di questo dispositivo non funziona.' : 'Su questo dispositivo manca la voce italiana. Installala dalle impostazioni, alla voce “sintesi vocale”.');
  }
  const f = corrente = new SpeechSynthesisUtterance(frase(e));
  f.lang = 'it-IT'; f.rate = .95;
  if (v) f.voice = v;
  const ferma = () => { if (f !== corrente) return; zitta(); muta(navigator.onLine ? 'La voce non è partita. Controlla la sintesi vocale italiana nelle impostazioni del dispositivo.' : 'Senza rete la voce di questo dispositivo non funziona.'); };
  f.onstart = () => { if (f === corrente) clearTimeout(attesa); };
  f.onend = () => { if (f === corrente) { corrente = null; clearTimeout(attesa); } };
  f.onerror = x => { if (!/interrupted|canceled/.test(x.error)) ferma(); };
  attesa = setTimeout(ferma, 5000);
  sintesi.speak(f);
}
