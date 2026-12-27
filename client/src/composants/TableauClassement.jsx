import { formaterDuree } from '../outils/format.js'
import { Avatar } from './Avatar.jsx'
import { t } from '../outils/langue.js'

const MEDAILLES = { 1: '🥇', 2: '🥈', 3: '🥉' }

// colonnes : la dernière colonne change selon le classement (durée d'un quiz, ou nombre de quiz joués)
export function TableauClassement({ lignes, derniereColonne }) {
  if (lignes.length === 0) {
    return <p className="vide">{t('Personne n’est encore classé.')}</p>
  }
  return (
    <table className="tableau">
      <thead>
        <tr>
          <th scope="col">{t('Rang')}</th>
          <th scope="col">{t('Joueur')}</th>
          <th scope="col" className="nombre">{t('Score')}</th>
          <th scope="col" className="nombre">{derniereColonne === 'duree' ? t('Durée') : t('Quiz joués')}</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map((l) => (
          <tr key={l.pseudo}>
            <td><span aria-hidden="true">{MEDAILLES[l.rang] ?? ''}</span> {l.rang}</td>
            <td><span className="cellule-joueur"><Avatar utilisateur={l} /> {l.pseudo}</span></td>
            <td className="nombre">{l.score}</td>
            <td className="nombre">{derniereColonne === 'duree' ? formaterDuree(l.dureeSecondes) : l.quizJoues}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
