import { useEffect, useRef, useState } from 'react'
import { ANNONCES } from '../outils/annonces.js'
import { CarteAnnonce } from './AnnonceSite.jsx'
import { useAnnoncesSite } from '../hooks/useAnnoncesSite.js'
import { t } from '../outils/langue.js'

// Un bloc d'annonce, entre deux contenus des pages publiques.
// Sans régie configurée : une des annonces du site (écrites dans l'administration), sinon rien
// (en développement, un cadre pointillé montre l'emplacement).
// maison={false} : seulement la régie (sur l'accueil, les annonces du site sont déjà dans « À la une »).
export function Annonce({ maison = true }) {
  const ref = useRef(null)
  const actif = ANNONCES.client && ANNONCES.emplacement
  useEffect(() => {
    if (!actif || ref.current?.dataset.adsbygoogleStatus) return
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}) } catch { /* bloqueur de publicité : on ignore */ }
  }, [actif])

  if (!actif) return maison ? <AnnonceMaison /> : null
  return (
    <aside className="annonce" aria-label={t('Annonce')}>
      <span className="annonce-etiquette">{t('Annonce')}</span>
      <ins ref={ref} className="adsbygoogle" style={{ display: 'block' }} data-ad-client={ANNONCES.client}
        data-ad-slot={ANNONCES.emplacement} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  )
}

// Une annonce du site, tirée au hasard (une fois par affichage)
function AnnonceMaison() {
  const annonces = useAnnoncesSite()
  const [hasard] = useState(() => Math.random())
  if (annonces.length === 0) {
    return import.meta.env.DEV ? <div className="annonce annonce-demo" aria-hidden="true">{t('Emplacement d’annonce')}</div> : null
  }
  return (
    <aside className="annonce annonce-maison" aria-label={t('Annonce')}>
      <CarteAnnonce annonce={annonces[Math.floor(hasard * annonces.length)]} compacte />
    </aside>
  )
}
