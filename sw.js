// Uso offline: tutti i file vengono copiati sul telefono alla prima apertura.
// A ogni modifica dell'app va aumentata VERSIONE, altrimenti i telefoni restano alla copia vecchia.
const VERSIONE = 'sequenze-27';
const FILE = ['./', 'index.html', 'stile.css', 'app.js', 'animazione.js', 'immagine.js', 'grafica.js', 'voce.js', 'tocco.js', 'statistiche.js', 'schede.js', 'mascotte.js', 'comparse.js', 'manifest.webmanifest', 'font/jetbrains-mono.woff2', 'font/figtree.woff2',
  'ghiaccio.webp', 'ghiaccio-notte.webp',
  'motore/index.js', 'motore/catalogo.js', 'motore/motore.js', 'motore/modifica.js', 'motore/cluster.js', 'motore/testi.js', 'motore/traccia.js',
  'icone/icona-180.png', 'icone/icona-192.png', 'icone/icona-512.png'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(VERSIONE);
  await cache.addAll(FILE.map(f => new Request(f, { cache: 'reload' })));
  // Le versioni fino alla 9 non sanno chiedere l'aggiornamento: solo da quelle si passa subito.
  if ((await caches.keys()).some(k => /^sequenze-\d$/.test(k))) await self.skipWaiting();
})()));
self.addEventListener('message', e => { if (e.data === 'aggiorna') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  // Solo le cache di quest'app: sullo stesso indirizzo possono essercene altre.
  for (const k of await caches.keys()) if (k.startsWith('sequenze-') && k !== VERSIONE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSIONE);
    return await cache.match(e.request, { ignoreSearch: true }) ?? fetch(e.request);
  })());
});
