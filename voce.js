// Voce registrata: un solo file con una frase per ogni elemento. Non dipende dalle voci installate sul telefono e funziona senza rete.
let dati = null, attesa = null, ultima = 0;
const audio = new Audio();

/** Carica le registrazioni in anticipo, così al tocco la voce parte subito. */
export function preparaVoce() {
  attesa ??= Promise.all(['voce.json', 'voce.mp3'].map(f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return f.endsWith('json') ? r.json() : r.arrayBuffer(); })))
    .then(([indice, suono]) => { dati = { indice, suono }; }, () => { attesa = null; });
  return attesa;
}

export const zitta = () => { ultima++; audio.pause(); };

/** Pronuncia nome e fili dell'elemento. */
export function parla(id) {
  zitta();
  const turno = ultima;
  const suona = () => {
    if (turno !== ultima || !dati?.indice[id]) return;
    const [da, lungo] = dati.indice[id];
    if (audio.src) URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(new Blob([dati.suono.slice(da, da + lungo)], { type: 'audio/mpeg' }));
    audio.play().catch(() => {}); // interrotta da un altro tocco
  };
  if (dati) suona(); else preparaVoce().then(suona);
}
