import { useEffect, useEffectEvent, useRef } from 'react'
import { CANAL_ONGLETS } from '../outils/onglets.js'

const DELAI_FENETRE = 1000   // une fenêtre quittée plus d'1 s (une fraction de seconde peut être un artefact du système)
const PAUSE_ALERTE = 3000    // une même alerte au plus toutes les 3 s (un départ déclenche souvent plusieurs événements)

// Surveille l'élève pendant un test. Les écarts détectés :
// - ONGLET_CACHE        : il a changé d'onglet ou réduit la fenêtre
// - FENETRE_QUITTEE     : il est passé dans une autre application ou une autre fenêtre
// - PLEIN_ECRAN_QUITTE  : il est sorti du plein écran (Échap)
// - AUTRE_ONGLET        : un autre onglet du site s'est ouvert dans ce navigateur
// - PAGE_QUITTEE        : il recharge ou ferme la page (envoyé par sendBeacon, qui part même si la page se ferme)
// - COPIE               : il a essayé de copier ou d'ouvrir le menu du clic droit (bloqué)
// exclure = true (examen, session surveillée) : au premier écart, signale(type) est appelé UNE seule fois.
// exclure = false (session libre) : chaque écart appelle alerte(type) ; l'élève continue, le professeur est prévenu.
// Une tentative de copie appelle toujours alerte('COPIE') : elle est notée, elle n'exclut pas.
// La surveillance du navigateur ne voit pas tout (un téléphone à côté, un 2e ordinateur) : le serveur,
// lui, refuse en plus toute réponse qui vient d'un autre navigateur que celui qui a commencé.
export function useSurveillance({ actif, partieId, pleinEcranExige, exclure = true, signale, alerte }) {
  const dejaSignale = useRef(false)
  const dernieres = useRef({})

  const surAlerte = useEffectEvent((type) => {
    const maintenant = performance.now()
    if (maintenant - (dernieres.current[type] ?? -Infinity) < PAUSE_ALERTE) return
    dernieres.current[type] = maintenant
    alerte?.(type)
  })
  const surEcart = useEffectEvent((type) => {
    if (!exclure) { surAlerte(type); return }
    if (dejaSignale.current) return
    dejaSignale.current = true
    signale(type)
  })
  const surDepart = useEffectEvent(() => {
    if (exclure && dejaSignale.current) return
    dejaSignale.current = true
    const corps = new Blob([JSON.stringify({ type: 'PAGE_QUITTEE' })], { type: 'application/json' })
    navigator.sendBeacon(`/api/v1/parties/${partieId}/incidents`, corps)
  })

  useEffect(() => {
    if (!actif) return undefined
    let minuteurFenetre = null

    const visibilite = () => {
      if (document.visibilityState !== 'hidden') return
      clearTimeout(minuteurFenetre)          // l'onglet caché suffit : pas d'alerte « fenêtre » en double
      surEcart('ONGLET_CACHE')
    }
    const perteFocus = () => {
      clearTimeout(minuteurFenetre)
      minuteurFenetre = setTimeout(() => { if (document.visibilityState === 'visible') surEcart('FENETRE_QUITTEE') }, DELAI_FENETRE)
    }
    const retourFocus = () => clearTimeout(minuteurFenetre)
    // Plein écran : l'événement, plus une vérification chaque seconde (filet de sécurité si un événement se perd).
    // On ne sanctionne qu'après être entré en plein écran pendant le test.
    let entreEnPleinEcran = Boolean(document.fullscreenElement)
    const pleinEcran = () => {
      if (!pleinEcranExige) return
      if (document.fullscreenElement) { entreEnPleinEcran = true; return }
      if (entreEnPleinEcran) surEcart('PLEIN_ECRAN_QUITTE')
    }
    const verification = pleinEcranExige ? setInterval(pleinEcran, 1000) : null
    const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CANAL_ONGLETS) : null
    if (canal) canal.onmessage = (e) => { if (e.data?.type === 'nouvel-onglet') surEcart('AUTRE_ONGLET') }
    // Pas de clic droit ni de copier pendant le test : bloqué, et noté
    const copie = (e) => { e.preventDefault(); surAlerte('COPIE') }

    document.addEventListener('visibilitychange', visibilite)
    window.addEventListener('blur', perteFocus)
    window.addEventListener('focus', retourFocus)
    document.addEventListener('fullscreenchange', pleinEcran)
    window.addEventListener('pagehide', surDepart)
    document.addEventListener('contextmenu', copie)
    document.addEventListener('copy', copie)
    document.addEventListener('cut', copie)
    return () => {
      clearTimeout(minuteurFenetre)
      clearInterval(verification)
      document.removeEventListener('visibilitychange', visibilite)
      window.removeEventListener('blur', perteFocus)
      window.removeEventListener('focus', retourFocus)
      document.removeEventListener('fullscreenchange', pleinEcran)
      window.removeEventListener('pagehide', surDepart)
      document.removeEventListener('contextmenu', copie)
      document.removeEventListener('copy', copie)
      document.removeEventListener('cut', copie)
      canal?.close()
    }
  }, [actif, pleinEcranExige])
}
