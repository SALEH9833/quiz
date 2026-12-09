import { formaterDuree } from '../outils/format.js'

const MEDAILLES = { 1: '🥇', 2: '🥈', 3: '🥉' }

// colonnes : la dernière colonne change selon le classement (durée d'un quiz, ou nombre de quiz joués)
export function TableauClassement({ lignes, derniereColonne }) {
  if (lignes.length === 0) {
    return <p className="vide">Personne n’est encore classé. Jouez en étant connecté pour apparaître ici !</p>
  }
  return (
    <table className="tableau">
      <thead>
        <tr>
          <th scope="col">Rang</th>
          <th scope="col">Joueur</th>
          <th scope="col" className="nombre">Score</th>
          <th scope="col" className="nombre">{derniereColonne === 'duree' ? 'Durée' : 'Quiz joués'}</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map((l) => (
          <tr key={l.pseudo}>
            <td><span aria-hidden="true">{MEDAILLES[l.rang] ?? ''}</span> {l.rang}</td>
            <td>{l.pseudo}</td>
            <td className="nombre">{l.score}</td>
            <td className="nombre">{derniereColonne === 'duree' ? formaterDuree(l.dureeSecondes) : l.quizJoues}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
