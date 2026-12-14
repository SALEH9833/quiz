import { useApi } from '../../hooks/useApi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ListeParties } from '../../composants/ListeParties.jsx'
import { formaterDuree } from '../../outils/format.js'

// BF-C05 : le rapport complet d'un quiz — chiffres, réussite par question, et qui l'a passé
// filtres : « ?type=…&du=…&au=… » appliqués à la liste des joueurs (les chiffres restent ceux de tout le quiz)
export function RapportQuiz({ quizId, titreQuiz, filtres = '' }) {
  const stats = useApi(`/createur/quiz/${quizId}/statistiques`)
  const parties = useApi(`/createur/quiz/${quizId}/parties${filtres}`)

  if (stats.chargement || parties.chargement) return <Chargement />
  const erreur = stats.erreur ?? parties.erreur
  if (erreur) return <MessageErreur erreur={erreur} reessayer={() => { stats.recharger(); parties.recharger() }} />

  const s = stats.donnees
  const chiffres = [
    ['Parties terminées', s.parties],
    ['Joueurs inscrits', s.joueurs],
    ['En invité', s.partiesInvites],
    ['Score moyen', s.scoreMoyen],
    ['Meilleur score', s.meilleurScore],
    ['Durée moyenne', formaterDuree(s.dureeMoyenneSecondes)],
  ]

  return (
    <>
      <div className="cartes-chiffres">
        {chiffres.map(([libelle, valeur]) => (
          <div key={libelle} className="carte-chiffre"><span>{libelle}</span><strong>{valeur}</strong></div>
        ))}
      </div>

      <section className="carte">
        <h2 className="titre-carte">Les joueurs{filtres && <small className="titre-filtre"> · filtrés</small>}</h2>
        <ListeParties parties={parties.donnees.parties} titreQuiz={titreQuiz} />
      </section>

      <div className="rapport-grille">
        <section className="carte">
          <h2 className="titre-carte">Réussite par question</h2>
          {s.parties === 0 ? <p className="vide">Pas encore de réponses.</p> : (
            <ol className="taux">
              {s.questions.map((q) => (
                <li key={q.id}>
                  <div className="taux-texte"><span dir="auto">{q.ordre}. {q.enonce}</span><strong>{q.tauxReussite} %</strong></div>
                  <div className="taux-barre" role="img" aria-label={`${q.tauxReussite} % de bonnes réponses sur ${q.reponses}`}>
                    <div className={`taux-remplissage${q.tauxReussite < 40 ? ' taux-faible' : ''}`} style={{ width: `${q.tauxReussite}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
          {s.questions.some((q) => q.reponses > 0 && q.tauxReussite < 40) && (
            <p className="aide">En brique : moins de 40 % de réussite. La question est peut-être ambiguë ou trop difficile.</p>
          )}
        </section>
      </div>
    </>
  )
}
