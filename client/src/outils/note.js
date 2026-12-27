// Le barème : les points d'une partie, et la note ramenée sur 20
import { LOCALE, fraction, forme } from './langue.js'
const NOMBRE = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 })

// 1,5 ; 12 ; 0,25
export const formaterPoints = (n) => NOMBRE.format(Number(n) || 0)

// La note sur 20, arrondie au centième (null si le quiz ne vaut aucun point)
export function noteSur20(obtenus, total) {
  if (!(Number(total) > 0)) return null
  return Math.round((Number(obtenus) / Number(total)) * 2000) / 100
}

// « 6 / 10 pts · 12 / 20 » (ou seulement les points s'il n'y a pas de barème)
export function texteNote(obtenus, total) {
  const n = noteSur20(obtenus, total)
  const points = `${fraction(formaterPoints(obtenus), formaterPoints(total))} ${forme(Number(total), 'pt')}`
  return n === null ? points : `${points} · ${fraction(formaterPoints(n), 20)}`
}

// Des points tapés par le professeur : « 1 », « 1,5 », « 2.25 » ; de 0 à 100 par quarts de point (null sinon)
export function lirePoints(texte) {
  const t = String(texte ?? '').trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return n <= 100 && Number.isInteger(n * 4) ? n : null
}
