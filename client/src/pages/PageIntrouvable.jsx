import { Link } from 'react-router'
import { Icone } from '../composants/Icone.jsx'
import { t } from '../outils/langue.js'

export function PageIntrouvable() {
  return (
    <section className="page-vide">
      <span className="icone-tuile icone-tuile-grande"><Icone nom="alerte" taille={32} /></span>
      <p className="code-erreur">{t('Erreur 404')}</p>
      <h1>{t('Page introuvable')}</h1>
      <p className="introduction">{t('Cette adresse ne correspond à aucune page du site.')}</p>
      <Link to="/" className="bouton bouton-pilule">{t('Voir les quiz')}</Link>
    </section>
  )
}
