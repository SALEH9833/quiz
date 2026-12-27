import { LOCALE } from './langue.js'
// Devoir à la maison : la date limite, lisible et dans un champ « date et heure »
const FORMAT = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

// « lundi 22 décembre à 23:59 » (le « à » vient du format français)
export function formaterEcheance(iso) {
  return iso ? FORMAT.format(new Date(iso)) : ''
}

// Pour un <input type="datetime-local"> : « 2026-12-22T23:59 », à l'heure de l'appareil
export function versChamp(date) {
  const d = new Date(date)
  const z = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`
}

// Le champ rempli → une date ISO pour le serveur (null si vide ou illisible)
export function depuisChamp(valeur) {
  if (!valeur) return null
  const d = new Date(valeur)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

// Par défaut : dans une semaine, à 23 h 59
export function echeanceParDefaut() {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  d.setHours(23, 59, 0, 0)
  return versChamp(d)
}
