// Retire the old offline shell on the Access-protected website.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const legacyCaches = new Set([
      'umps-ondemand-art',
      'umps-lazy-chunks',
      'umps-fonts',
      'pipmint-static-images',
      'pipmint-pages',
      'pipmint-frame-images-v2',
    ])
    const names = await caches.keys()
    await Promise.all(names.filter((name) =>
      legacyCaches.has(name) || name.startsWith('workbox-precache-')
    ).map((name) => caches.delete(name)))
    await self.clients.claim()
    await self.registration.unregister()
  })())
})
