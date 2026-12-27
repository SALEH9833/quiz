// Le service worker de l'application (PWA) et des notifications.
// - Les fichiers du site (JS, CSS, polices, images) sont gardés : l'application s'ouvre vite, même avec un réseau lent.
// - Les pages sont demandées au réseau d'abord ; sans réseau, la dernière version gardée, sinon la page « Hors connexion ».
// - L'API (/api/…) n'est JAMAIS gardée : scores, sessions et examens restent toujours en direct (pas de triche possible).
// - Les notifications (Web Push) s'affichent même quand le site est fermé.
const VERSION = 'quiz-v1'
const FICHIERS = `${VERSION}-fichiers`
const PAGES = `${VERSION}-pages`
const A_GARDER = ['/', '/hors-ligne.html', '/favicon.svg', '/icones/icone-192.png', '/manifest.webmanifest']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(A_GARDER)))
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const nom of await caches.keys()) if (!nom.startsWith(VERSION)) await caches.delete(nom)
    await self.clients.claim()
  })())
})

// La page propose « Recharger » : la nouvelle version prend la main tout de suite
// (seulement depuis une page du site : une autre origine ne peut pas déclencher la mise à jour)
self.addEventListener('message', (e) => {
  if (e.origin === self.location.origin && e.data === 'ACTIVER') self.skipWaiting()
})

self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET') return
  const url = new URL(r.url)
  if (url.origin !== self.location.origin) return               // autres sites : le navigateur s'en charge
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js' || url.pathname === '/bac-a-sable.html') return

  // Les pages : réseau d'abord, puis la page gardée, puis « Hors connexion »
  if (r.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const reponse = await fetch(r)
        if (reponse.ok) (await caches.open(PAGES)).put('/', reponse.clone())
        return reponse
      } catch {
        return (await caches.match('/')) ?? (await caches.match('/hors-ligne.html'))
      }
    })())
    return
  }

  // Les fichiers avec empreinte (/assets/…) ne changent jamais : gardés dès la première fois
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith((async () => {
      const garde = await caches.match(r)
      if (garde) return garde
      const reponse = await fetch(r)
      if (reponse.ok) (await caches.open(FICHIERS)).put(r, reponse.clone())
      return reponse
    })())
    return
  }

  // Le reste (icônes, images du site) : la version gardée tout de suite, rafraîchie en arrière-plan
  if (/\.(png|svg|jpg|jpeg|webp|woff2?|webmanifest)$/.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(FICHIERS)
      const garde = await cache.match(r)
      const frais = fetch(r).then((reponse) => { if (reponse.ok) cache.put(r, reponse.clone()); return reponse }).catch(() => garde)
      return garde ?? frais
    })())
  }
})

// ---------- Notifications ----------
self.addEventListener('push', (e) => {
  let message
  try { message = e.data?.json() ?? {} } catch { message = { titre: 'Quiz', texte: e.data?.text() ?? '' } }
  const lien = typeof message.lien === 'string' && message.lien.startsWith('/') ? message.lien : '/'
  e.waitUntil(self.registration.showNotification(message.titre || 'Quiz', {
    body: message.texte || '',
    icon: '/icones/icone-192.png',
    badge: '/icones/icone-192.png',
    tag: message.type || 'quiz',
    data: { lien },
  }))
})

// Un appui sur la notification ouvre la bonne page (ou remet l'application au premier plan)
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const lien = e.notification.data?.lien || '/'
  e.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const ouverte = fenetres.find((f) => new URL(f.url).origin === self.location.origin)
    if (ouverte) { await ouverte.focus(); return ouverte.navigate(lien) }
    return self.clients.openWindow(lien)
  })())
})
