import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

const AVANTAGES = [
  ['trophee', t('Votre pseudo dans le classement de chaque quiz')],
  ['graphique', t('L’historique de vos parties et de vos scores')],
  ['chrono', t('Les invités peuvent jouer sans compte, hors classement')],
]

// Gabarit commun à la connexion et à l'inscription : le formulaire, et à côté ce qu'apporte un compte
export function PageAcces({ titre, children, avantages = AVANTAGES, titreAvantages = t('Avec un compte') }) {
  return (
    <section className="page-acces">
      <div className="acces-formulaire">
        <h1 className="titre-geant titre-moyen">{titre}</h1>
        {children}
      </div>
      <aside className="plateau plateau-acces">
        <p className="plateau-categorie">{titreAvantages}</p>
        <ul className="regles-plateau">
          {avantages.map(([icone, texte]) => (
            <li key={icone}><Icone nom={icone} /> {texte}</li>
          ))}
        </ul>
      </aside>
    </section>
  )
}
