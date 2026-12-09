import { Icone } from './Icone.jsx'

// Une liste vide : une icône, une phrase, et l'action qui permet d'en sortir
export function EtatVide({ icone = 'quiz', titre, texte, children }) {
  return (
    <div className="etat-vide">
      <span className="icone-tuile icone-tuile-grande"><Icone nom={icone} taille={28} /></span>
      <strong>{titre}</strong>
      {texte && <p>{texte}</p>}
      {children && <div className="etat-vide-actions">{children}</div>}
    </div>
  )
}
