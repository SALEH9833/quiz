import { Link } from 'react-router'
import { Icone } from '../../composants/Icone.jsx'
import { t } from '../../outils/langue.js'

// L'écran de fin d'une salle (examen ou session) : terminé, exclu, fermé…
export function Fin({ icone, titre, texte, danger = false, retour = { to: '/profil/examens', libelle: t('Retour à mes examens') }, children }) {
  return (
    <section className="salle-fin">
      <span className={`icone-tuile icone-tuile-grande${danger ? ' icone-tuile-erreur' : ''}`}><Icone nom={icone} taille={32} /></span>
      <h1>{titre}</h1>
      <p>{texte}</p>
      {children}
      {retour && <Link to={retour.to} state={retour.state} className="bouton bouton-pilule">{retour.libelle}</Link>}
    </section>
  )
}
