import { useEffect, useEffectEvent, useRef } from 'react'
import { CANAL_ONGLETS } from '../outils/onglets.js'

const DELAI_FENETRE = 1000   // une fenêtre quittée plus d'1 s (une fraction de seconde peut être un artefact du système)

// Surveille l'élève pendant un examen. Au premier écart, signale(type) est appelé UNE seule fois :
// - ONGLET_CACHE        : il a changé d'onglet ou réduit la fenêtre
// - FENETRE_QUITTEE     : il est passé dans une autre application ou une autre fenêtre
// - PLEIN_ECRAN_QUITTE  : il est sorti du plein écran (Échap)
// - AUTRE_ONGLET        : un autre onglet du site s'est ouvert dans ce navigateur
// - PAGE_QUITTEE        : il recharge ou ferme la page (envoyé par sendBeacon, qui part même si la page se ferme)
// La surveillance du navigateur ne voit pas tout (un téléphone à côté, un 2e ordinateur) : le serveur,
// lui, refuse en plus toute réponse qui vient d'un autre navigateur que celui qui a commencé.
export function useSurveillance({ actif, partieId, pleinEcranExige, signale }) {
  const dejaSignale = useRef(false)
  const surEcart = useEffectEvent((type) => {
    if (dejaSignale.current) return
    dejaSignale.current = true
    signale(type)
  })

  useEffect(() => {
    if (!actif) return undefined
    let minuteurFenetre = null

    const visibilite = () => { if (document.visibilityState === 'hidden') surEcart('ONGLET_CACHE') }
    const perteFocus = () => { minuteurFenetre = setTimeout(() => surEcart('FENETRE_QUITTEE'), DELAI_FENETRE) }
    const retourFocus = () => clearTimeout(minuteurFenetre)
    const pleinEcran = () => { if (pleinEcranExige && !document.fullscreenElement) surEcart('PLEIN_ECRAN_QUITTE') }
    const pageQuittee = () => {
      if (dejaSignale.current) return
      dejaSignale.current = true
      const corps = new Blob([JSON.stringify({ type: 'PAGE_QUITTEE' })], { type: 'application/json' })
      navigator.sendBeacon(`/api/v1/parties/${partieId}/incidents`, corps)
    }
    const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CANAL_ONGLETS) : null
    if (canal) canal.onmessage = (e) => { if (e.data?.type === 'nouvel-onglet') surEcart('AUTRE_ONGLET') }
    // Pas de clic droit ni de copier pendant l'examen
    const bloquer = (e) => e.preventDefault()

    document.addEventListener('visibilitychange', visibilite)
    window.addEventListener('blur', perteFocus)
    window.addEventListener('focus', retourFocus)
    document.addEventListener('fullscreenchange', pleinEcran)
    window.addEventListener('pagehide', pageQuittee)
    document.addEventListener('contextmenu', bloquer)
    document.addEventListener('copy', bloquer)
    return () => {
      clearTimeout(minuteurFenetre)
      document.removeEventListener('visibilitychange', visibilite)
      window.removeEventListener('blur', perteFocus)
      window.removeEventListener('focus', retourFocus)
      document.removeEventListener('fullscreenchange', pleinEcran)
      window.removeEventListener('pagehide', pageQuittee)
      document.removeEventListener('contextmenu', bloquer)
      document.removeEventListener('copy', bloquer)
      canal?.close()
    }
  }, [actif, partieId, pleinEcranExige])
}
