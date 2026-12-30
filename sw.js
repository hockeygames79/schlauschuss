// Offline-Speicher: Damit läuft das Quiz auch ohne Netz.
// Beim Bauen setzt werkzeuge/offline.js die Version und die Dateiliste ein (nicht von Hand ändern).
const VERSION = "0df5aa191445";
const DATEIEN = ["app.webmanifest","assets/index-BSDOSTjb.css","assets/index-JSy1wh66.js","index.html","symbol-180.png","symbol-192.png","symbol-512.png","symbol-rund-512.png","symbol.svg"];

// Unter derselben Adresse liegen noch andere Spiele: nur Speicher mit dem eigenen Vorsatz anfassen
const VORSATZ = 'schlauschuss-';
const SPEICHER = VORSATZ + VERSION;
// Manche Server schicken „Vary: Origin“ mit. Ohne ignoreVary gilt eine gespeicherte Datei dann als unpassend
const ausSpeicher = async (was) => (await caches.open(SPEICHER)).match(was, { ignoreVary: true });
const adresse = (datei) => new URL(datei, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const speicher = await caches.open(SPEICHER);
    await speicher.addAll(DATEIEN.map((d) => new Request(adresse(d), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const alte = (await caches.keys()).filter((n) => n.startsWith(VORSATZ) && n !== SPEICHER);
    await Promise.all(alte.map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(request.mode === 'navigate' ? seite(request) : datei(request));
});

/** Die Seite kommt aus dem Netz, damit man immer die neueste Version hat. Ohne Netz oder nach 3 Sekunden aus dem Speicher. */
async function seite(request) {
  const gemerkt = await ausSpeicher(adresse('index.html'));
  const ausNetz = fetch(request.url, { cache: 'no-cache' }).then((a) => (a.ok || !gemerkt ? a : gemerkt));
  if (!gemerkt) return ausNetz;
  const zuLangsam = new Promise((fertig) => { setTimeout(fertig, 3000, gemerkt); });
  return Promise.race([ausNetz.catch(() => gemerkt), zuLangsam]);
}

/** Alles andere hat eine Version im Namen oder ändert sich fast nie: zuerst aus dem Speicher. */
async function datei(request) {
  return (await ausSpeicher(request)) ?? fetch(request);
}
