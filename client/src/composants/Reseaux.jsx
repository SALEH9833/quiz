import { useState } from 'react'
import { AUTEUR, RESEAUX } from '../outils/auteur.js'

// Pictogrammes simples des réseaux (traits, comme les autres icônes du site)
const TRACES = {
  tiktok: <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2.2 4.4 5 4.6" />,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" /></>,
  linkedin: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 10.5V17M8 7.2v.1M12 17v-6.5M12 13.3c0-1.6 1.1-2.8 2.5-2.8S17 11.4 17 13v4" /></>,
  facebook: <path d="M14.5 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.6V3.7a21 21 0 0 0-2.4-.1c-2.4 0-4 1.4-4 4.1v2.2H8.6V13h2.7v8" />,
  whatsapp: <><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" /><path d="M9 8.6c0 3.4 2.9 6.3 6.4 6.4l1.2-1.4-1.9-1-1 .9a5 5 0 0 1-2.6-2.6l.9-1-1-1.9z" /></>,
}

export function IconeReseau({ nom, taille = 20 }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TRACES[nom]}</svg>
  )
}

// Les liens vers les réseaux de l'auteur ; avecCompte : affiche aussi le nom du compte
export function LiensReseaux({ avecCompte = false }) {
  return (
    <ul className={`reseaux${avecCompte ? ' reseaux-detail' : ''}`}>
      {RESEAUX.map((r) => (
        <li key={r.nom}>
          <a href={r.lien} target="_blank" rel="noopener noreferrer" aria-label={`${r.nom} : ${r.compte}`} title={r.nom}>
            <IconeReseau nom={r.icone} />
            {avecCompte && <span><strong>{r.nom}</strong><small>{r.compte}</small></span>}
          </a>
        </li>
      ))}
    </ul>
  )
}

// La photo de l'auteur ; sans fichier, ses initiales
export function PhotoAuteur({ taille = 160 }) {
  const [absente, setAbsente] = useState(false)
  const initiales = AUTEUR.nom.split(' ').slice(0, 2).map((m) => m[0]).join('')
  return absente ? (
    <span className="photo-auteur photo-initiales" style={{ width: taille, height: taille, fontSize: taille / 2.8 }} aria-label={AUTEUR.nom}>{initiales}</span>
  ) : (
    <img className="photo-auteur" src={AUTEUR.photo} alt={`Photo de ${AUTEUR.nom}`} width={taille} height={taille}
      loading="lazy" onError={() => setAbsente(true)} />
  )
}
