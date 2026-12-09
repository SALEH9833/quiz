import { Icone } from './Icone.jsx'
import { Confettis, Medaille } from './Decor.jsx'

const AVANTAGES = [
  ['trophee', 'Votre pseudo au classement de chaque quiz'],
  ['graphique', 'L’historique de vos parties et vos meilleurs scores'],
  ['chrono', 'Toujours gratuit, et les invités peuvent jouer sans compte'],
]

// Gabarit commun à la connexion et à l'inscription : le plateau d'un côté, le formulaire de l'autre
export function PageAcces({ surTitre, titre, children }) {
  return (
    <section className="page-acces">
      <aside className="plateau plateau-acces">
        <Confettis style={{ top: -40, right: 60 }} />
        <Medaille numero={1} style={{ top: -30, right: -20, transform: 'rotate(10deg)' }} />
        <p className="plateau-categorie">{surTitre}</p>
        <p className="plateau-question">Montez sur le podium.</p>
        <ul className="regles-plateau">
          {AVANTAGES.map(([icone, texte]) => (
            <li key={icone}><Icone nom={icone} /> {texte}</li>
          ))}
        </ul>
      </aside>
      <div className="acces-formulaire">
        <h1 className="titre-geant titre-moyen">{titre}</h1>
        {children}
      </div>
    </section>
  )
}
