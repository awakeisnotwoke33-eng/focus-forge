const CACHE = 'focusforge-v53';
const ASSETS = ['./','./index.html','./manifest.json','./assets/icon-192.png','./assets/icon-512.png','./css/styles.css','./js/i18n.js','./js/i18n-strings.js','./js/config.js','./js/sync.js','./js/resources.js','./js/store.js','./js/methods.js','./js/audio.js','./js/confetti.js','./js/views.js','./js/app.js','./manifest.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).catch(()=>{})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).catch(()=>caches.match('./index.html'))));
});
