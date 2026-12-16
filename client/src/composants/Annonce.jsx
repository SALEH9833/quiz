import { useEffect, useRef } from 'react'
import { ANNONCES } from '../outils/annonces.js'

// Un bloc d'annonce, entre deux contenus des pages publiques. Sans configuration : rien
// (en développement, un cadre pointillé montre l'emplacement).
export function Annonce() {
  const ref = useRef(null)
  const actif = ANNONCES.client && ANNONCES.emplacement
  useEffect(() => {
    if (!actif || ref.current?.dataset.adsbygoogleStatus) return
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}) } catch { /* bloqueur de publicité : on ignore */ }
  }, [actif])

  if (!actif) {
    return import.meta.env.DEV ? <div className="annonce annonce-demo" aria-hidden="true">Emplacement d’annonce</div> : null
  }
  return (
    <aside className="annonce" aria-label="Annonce">
      <span className="annonce-etiquette">Annonce</span>
      <ins ref={ref} className="adsbygoogle" style={{ display: 'block' }} data-ad-client={ANNONCES.client}
        data-ad-slot={ANNONCES.emplacement} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  )
}
