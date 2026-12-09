import { Link, useParams } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDuree } from '../../outils/format.js'

// BF-C05 : comment mon quiz est joué, et quelles questions posent problème
export function Statistiques() {
  const { id } = useParams()
  const { donnees: s, erreur, chargement, recharger } = useApi(`/createur/quiz/${id}/statistiques`)

  if (chargement) return <Chargement />
  if (erreur) {
    return (
      <section className="page">
        <MessageErreur erreur={erreur} reessayer={erreur.statut >= 500 || erreur.statut === 0 ? recharger : undefined} />
        <Link to="/createur">← Mes quiz</Link>
      </section>
    )
  }

  const chiffres = [
    ['Parties terminées', s.parties],
    ['Joueurs inscrits', s.joueurs],
    ['Parties en invité', s.partiesInvites],
    ['Score moyen', s.scoreMoyen],
    ['Meilleur score', s.meilleurScore],
    ['Durée moyenne', formaterDuree(s.dureeMoyenneSecondes)],
  ]

  return (
    <section className="page">
      <p className="fil"><Link to={`/createur/quiz/${id}`}>← {s.titre}</Link></p>
      <div className="titre-actions">
        <h1>Statistiques</h1>
        <BadgeStatut statut={s.statut} />
      </div>

      <dl className="infos">
        {chiffres.map(([libelle, valeur]) => (
          <div key={libelle}><dt>{libelle}</dt><dd>{valeur}</dd></div>
        ))}
      </dl>

      <h2>Taux de réussite par question</h2>
      {s.parties === 0 ? (
        <p className="vide">Personne n’a encore terminé ce quiz.</p>
      ) : (
        <ol className="taux">
          {s.questions.map((q) => (
            <li key={q.id}>
              <div className="taux-texte">
                <span>{q.ordre}. {q.enonce}</span>
                <strong>{q.tauxReussite} %</strong>
              </div>
              <div className="taux-barre" role="img" aria-label={`${q.tauxReussite} % de bonnes réponses sur ${q.reponses}`}>
                <div className={`taux-remplissage${q.tauxReussite < 40 ? ' taux-faible' : ''}`} style={{ width: `${q.tauxReussite}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
      {s.questions.some((q) => q.reponses > 0 && q.tauxReussite < 40) && (
        <p className="aide">En rouge : moins de 40 % de réussite. La question est peut-être ambiguë ou trop difficile.</p>
      )}
    </section>
  )
}
