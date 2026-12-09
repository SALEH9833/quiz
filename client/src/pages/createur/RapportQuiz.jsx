import { useApi } from '../../hooks/useApi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { colonnesParties } from '../../outils/colonnesParties.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { TableTriable } from '../../composants/TableTriable.jsx'
import { formaterDuree, pluriel } from '../../outils/format.js'

// BF-C05 : le rapport complet d'un quiz — chiffres, réussite par question, et qui l'a passé
export function RapportQuiz({ quizId }) {
  const stats = useApi(`/createur/quiz/${quizId}/statistiques`)
  const parties = useApi(`/createur/quiz/${quizId}/parties`)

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

      <div className="rapport-grille">
        <section className="carte">
          <h2 className="titre-carte">Qui a passé ce quiz</h2>
          <p className="aide">{pluriel(parties.donnees.parties.length, 'partie terminée', 'parties terminées')}. Cliquez sur un titre de colonne pour trier.</p>
          <TableTriable
            colonnes={colonnesParties()}
            lignes={parties.donnees.parties}
            triInitial={{ cle: 'score', sens: 'desc' }}
            vide="Personne n’a encore terminé ce quiz."
          />
        </section>

        <section className="carte">
          <h2 className="titre-carte">Réussite par question</h2>
          {s.parties === 0 ? <p className="vide">Pas encore de réponses.</p> : (
            <ol className="taux">
              {s.questions.map((q) => (
                <li key={q.id}>
                  <div className="taux-texte"><span>{q.ordre}. {q.enonce}</span><strong>{q.tauxReussite} %</strong></div>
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
