import { Link, useSearchParams } from 'react-router'
import { parametres } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDate, pluriel } from '../../outils/format.js'
import { STATUTS } from '../../outils/statuts.js'

// BF-A01, BF-A02 : par défaut, les quiz à valider
export function AdminQuiz() {
  const [url, setUrl] = useSearchParams()
  const statut = url.get('statut') ?? 'SOUMIS'
  const { donnees, erreur, chargement, recharger } = useApi(`/admin/quiz${parametres({ statut: statut === 'TOUS' ? '' : statut })}`)

  return (
    <>
      <EnTetePage titre="Quiz à valider"
        resume={statut === 'SOUMIS' ? 'Les quiz soumis par les créateurs attendent votre décision.' : 'Tous les quiz, filtrés par statut.'} />
      <div className="filtres-boutons" role="group" aria-label="Filtrer par statut">
        {[...Object.keys(STATUTS), 'TOUS'].map((s) => (
          <button key={s} type="button" aria-pressed={statut === s} className={`pastille-bouton${statut === s ? ' actif' : ''}`}
            onClick={() => setUrl(s === 'SOUMIS' ? {} : { statut: s })}>
            {s === 'TOUS' ? 'Tous' : STATUTS[s].libelle}
          </button>
        ))}
      </div>

      {chargement && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees?.length === 0 && <p className="vide">{statut === 'SOUMIS' ? 'Aucun quiz à valider. 🎉' : 'Aucun quiz.'}</p>}
      {donnees?.length > 0 && (
        <div className="defilement">
          <table className="tableau">
            <thead>
              <tr><th scope="col">Quiz</th><th scope="col">Créateur</th><th scope="col">Catégorie</th><th scope="col">Statut</th><th scope="col">Créé le</th></tr>
            </thead>
            <tbody>
              {donnees.map((q) => (
                <tr key={q.id}>
                  <td><Link to={`/admin/quiz/${q.id}`}>{q.titre}</Link><br /><small className="aide">{pluriel(q.nombreQuestions, 'question')}</small></td>
                  <td>{q.createur}</td>
                  <td>{q.categorie}</td>
                  <td><BadgeStatut statut={q.statut} /></td>
                  <td>{formaterDate(q.creeLe)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
