// L'application installable (PWA) et les notifications, côté navigateur.
import { api } from '../api.js'

// ---------- Service worker et mises à jour ----------
let enregistrement = null

export async function enregistrerApplication() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  try {
    enregistrement = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    const signaler = (sw) => window.dispatchEvent(new CustomEvent('maj-disponible', { detail: sw }))
    if (enregistrement.waiting && navigator.serviceWorker.controller) signaler(enregistrement.waiting)
    enregistrement.addEventListener('updatefound', () => {
      const nouveau = enregistrement.installing
      nouveau?.addEventListener('statechange', () => {
        // Une nouvelle version est prête et une ancienne tourne encore : on propose de recharger
        if (nouveau.state === 'installed' && navigator.serviceWorker.controller) signaler(nouveau)
      })
    })
    let recharge = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!recharge) { recharge = true; window.location.reload() }
    })
    // Vérifier une nouvelle version de temps en temps (application laissée ouverte)
    setInterval(() => enregistrement.update().catch(() => {}), 60 * 60 * 1000)
  } catch { /* navigation privée, navigateur ancien : le site marche sans */ }
}

export function activerNouvelleVersion(sw) {
  sw?.postMessage('ACTIVER')
}

// ---------- Installation ----------
let invitation = null
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()                 // pas de bandeau automatique : notre bouton « Installer l'application »
  invitation = e
  window.dispatchEvent(new Event('installable'))
})
window.addEventListener('appinstalled', () => { invitation = null; window.dispatchEvent(new Event('installable')) })

export const estInstallee = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
export const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const peutInstaller = () => !estInstallee() && (Boolean(invitation) || estIOS())

// true : installée ; false : refusée ; null : sur iPhone, il faut passer par « Partager »
export async function installer() {
  if (!invitation) return null
  invitation.prompt()
  const { outcome } = await invitation.userChoice
  invitation = null
  window.dispatchEvent(new Event('installable'))
  return outcome === 'accepted'
}

// ---------- Notifications ----------
export const notificationsPossibles = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function cleEnOctets(base64) {
  const brut = atob((base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(brut, (c) => c.charCodeAt(0))
}

async function enregistrementPret() {
  return enregistrement ?? (await navigator.serviceWorker.ready)
}

export async function abonnementActuel() {
  if (!notificationsPossibles() || !navigator.serviceWorker.controller) return null
  return (await enregistrementPret()).pushManager.getSubscription()
}

// Abonne cet appareil : demande la permission, puis envoie l'abonnement au serveur
export async function activerNotifications() {
  const { cle, active } = await api.get('/notifications/cle')
  if (!active || !cle) throw new Error('inactif')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('refus')
  const reg = await enregistrementPret()
  const abonnement = (await reg.pushManager.getSubscription())
    ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleEnOctets(cle) }))
  await api.post('/notifications/abonnement', abonnement.toJSON())
  return abonnement
}

export async function desactiverNotifications() {
  const abonnement = await abonnementActuel()
  if (!abonnement) return
  await api.post('/notifications/desabonnement', { endpoint: abonnement.endpoint }).catch(() => {})
  await abonnement.unsubscribe().catch(() => {})
}
