import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FaFacebookF, FaGithub, FaInstagram, FaLinkedinIn, FaTiktok, FaWhatsapp } from 'react-icons/fa6'
import { AUTEUR, RESEAUX } from '../outils/auteur.js'
import { t } from '../outils/langue.js'

// Les vrais logos des réseaux (Font Awesome), avec la couleur de chaque marque au survol
const LOGOS = { tiktok: FaTiktok, instagram: FaInstagram, linkedin: FaLinkedinIn, github: FaGithub, facebook: FaFacebookF, whatsapp: FaWhatsapp }

export function IconeReseau({ nom, taille = 18 }) {
  const Logo = LOGOS[nom]
  return <Logo size={taille} aria-hidden="true" focusable="false" />
}

// Les liens vers les réseaux de l'auteur ; avecCompte : affiche aussi le nom du compte
export function LiensReseaux({ avecCompte = false }) {
  return (
    <ul className={`reseaux${avecCompte ? ' reseaux-detail' : ''}`}>
      {RESEAUX.map((r) => (
        <li key={r.nom}>
          <a href={r.lien} target="_blank" rel="noopener noreferrer" aria-label={`${r.nom} : ${r.compte}`} title={r.nom} className={`reseau-${r.icone}`}>
            <IconeReseau nom={r.icone} />
            {avecCompte && <span><strong>{r.nom}</strong><small>{r.compte}</small></span>}
          </a>
        </li>
      ))}
    </ul>
  )
}

// La photo de l'auteur ; sans fichier, ses initiales
// Un clic sur la photo l'agrandit (Échap, la croix ou un clic à côté la referment)
export function PhotoAuteur({ taille = 160 }) {
  const [absente, setAbsente] = useState(false)
  const [grande, setGrande] = useState(false)
  const initiales = AUTEUR.nom.split(' ').slice(0, 2).map((m) => m[0]).join('')
  useEffect(() => {
    if (!grande) return undefined
    const fermer = (e) => { if (e.key === 'Escape') setGrande(false) }
    document.addEventListener('keydown', fermer)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', fermer); document.body.style.overflow = '' }
  }, [grande])
  if (absente) {
    return <span className="photo-auteur photo-initiales" style={{ width: taille, height: taille, fontSize: taille / 2.8 }} aria-label={AUTEUR.nom}>{initiales}</span>
  }
  return (
    <>
      <button type="button" className="photo-bouton" onClick={() => setGrande(true)} aria-label={t('Agrandir la photo de {nom}', { nom: AUTEUR.nom })} title={t('Agrandir')}>
        <img className="photo-auteur" src={AUTEUR.photo} alt={t('Photo de {nom}', { nom: AUTEUR.nom })} width={taille} height={taille}
          loading="lazy" onError={() => setAbsente(true)} />
        <span className="photo-loupe" aria-hidden="true">+</span>
      </button>
      {/* Portail : rendu dans <body>, pour couvrir tout l'écran même dans une carte animée */}
      {grande && createPortal(
        <div className="photo-agrandie" role="dialog" aria-modal="true" aria-label={t('Photo de {nom}', { nom: AUTEUR.nom })} onClick={() => setGrande(false)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={AUTEUR.photo} alt={t('Photo de {nom}', { nom: AUTEUR.nom })} />
            <figcaption>{AUTEUR.nom} · {AUTEUR.marque}</figcaption>
          </figure>
          <button type="button" className="photo-fermer" aria-label={t('Fermer')} onClick={() => setGrande(false)}>×</button>
        </div>,
        document.body,
      )}
    </>
  )
}
