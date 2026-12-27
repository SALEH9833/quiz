import { t } from './langue.js'
// Le type d'appareil vu par la page. Le serveur fait sa propre détection (User-Agent) ;
// la page ne lui sert qu'à reconnaître l'iPad, qui se présente comme un Mac (mais a un écran tactile).
export const LIBELLES_APPAREILS = { ORDINATEUR: t('Ordinateur'), TABLETTE: t('Tablette'), TELEPHONE: t('Téléphone') }

export const ORDRE_APPAREILS = ['ORDINATEUR', 'TABLETTE', 'TELEPHONE']

// « ordinateur ou téléphone », « ordinateur, tablette ou téléphone »
export function listeAppareils(appareils) {
  const mots = ORDRE_APPAREILS.filter((a) => appareils.includes(a)).map((a) => LIBELLES_APPAREILS[a].toLowerCase())
  return mots.length > 1 ? `${mots.slice(0, -1).join(', ')} ou ${mots.at(-1)}` : mots[0]
}

export function appareilNavigateur() {
  const ua = navigator.userAgent
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'TABLETTE'
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'TABLETTE'
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'TELEPHONE'
  return 'ORDINATEUR'
}
