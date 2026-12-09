import { Link } from 'react-router'
import { BulleQuestion } from '../composants/Decor.jsx'
import { Icone } from '../composants/Icone.jsx'

export function PageIntrouvable() {
  return (
    <section className="page-vide">
      <BulleQuestion texte="?" couleur="var(--citron)" style={{ position: 'static', transform: 'rotate(-8deg)' }} />
      <p className="titre-geant">404</p>
      <h1>Mauvaise réponse !</h1>
      <p className="introduction">Cette adresse ne correspond à aucune page. Retentez votre chance avec un vrai quiz.</p>
      <Link to="/" className="bouton bouton-pilule bouton-citron">Retour aux quiz <Icone nom="fleche" /></Link>
    </section>
  )
}
