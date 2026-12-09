// Le type d'appareil vu par la page. Le serveur fait sa propre détection (User-Agent) ;
// la page ne lui sert qu'à reconnaître l'iPad, qui se présente comme un Mac (mais a un écran tactile).
export const LIBELLES_APPAREILS = { ORDINATEUR: 'Ordinateur', TABLETTE: 'Tablette', TELEPHONE: 'Téléphone' }

export function appareilNavigateur() {
  const ua = navigator.userAgent
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'TABLETTE'
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'TABLETTE'
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'TELEPHONE'
  return 'ORDINATEUR'
}
