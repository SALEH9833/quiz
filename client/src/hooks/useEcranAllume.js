import { useEffect } from 'react'

// Garde l'écran du téléphone allumé pendant la session (API Screen Wake Lock) : en attendant la question
// suivante, le téléphone ne se met plus en veille tout seul. Le navigateur relâche le verrou quand la page
// est cachée : on le redemande au retour. Navigateur trop ancien : rien ne se passe.
export function useEcranAllume(actif) {
  useEffect(() => {
    if (!actif || !('wakeLock' in navigator)) return undefined
    let verrou = null
    let vivant = true
    const demander = async () => {
      if (!vivant || document.visibilityState !== 'visible' || (verrou && !verrou.released)) return
      try { verrou = await navigator.wakeLock.request('screen') } catch { /* batterie faible, refus : tant pis */ }
    }
    const auRetour = () => { if (document.visibilityState === 'visible') demander() }
    demander()
    document.addEventListener('visibilitychange', auRetour)
    return () => {
      vivant = false
      document.removeEventListener('visibilitychange', auRetour)
      verrou?.release?.().catch(() => {})
    }
  }, [actif])
}
