import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { BadgeNiveau } from '../../composants/BadgeNiveau.jsx'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDate, pluriel } from '../../outils/format.js'

// BF-C04 : la liste de mes quiz, avec leur statut et le motif d'un refus
export function MesQuiz() {
  const { donnees, erreur, chargement, recharger } = useApi('/createur/quiz')

  return (
    <section>
      <EnTetePage titre="Mes quiz"
        resume={donnees ? `${pluriel(donnees.length, 'quiz')}, dont ${donnees.filter((q) => q.statut === 'PUBLIE').length} publié(s).` : null}>
        <Link to="/createur/nouveau" className="bouton bouton-pilule"><Icone nom="plus" taille={16} /> Nouveau quiz</Link>
      </EnTetePage>

      {chargement && <Chargement />}
      <MessageErreur erreur={erreur} reessayer={recharger} />
      {donnees?.length === 0 && (
        <div className="carte vide">
          <p>Vous n’avez encore créé aucun quiz.</p>
          <Link to="/createur/nouveau" className="bouton">Créer mon premier quiz</Link>
        </div>
      )}
      {donnees?.length > 0 && (
        <ul className="liste-quiz">
          {donnees.map((q) => (
            <li key={q.id} className="carte">
              <div className="liste-quiz-ligne">
                <div>
                  <h3><Link to={`/createur/quiz/${q.id}`}>{q.titre}</Link></h3>
                  <p className="meta">
                    {q.categorie} · <BadgeNiveau niveau={q.niveau} /> · {pluriel(q.nombreQuestions, 'question')} · créé le {formaterDate(q.creeLe)}
                  </p>
                </div>
                <BadgeStatut statut={q.statut} />
              </div>
              {q.statut === 'REFUSE' && q.motifRefus && (
                <p className="alerte alerte-erreur"><span><strong>Motif du refus :</strong> {q.motifRefus}</span></p>
              )}
              <div className="actions-gauche">
                <Link to={`/createur/quiz/${q.id}`}>{['BROUILLON', 'REFUSE'].includes(q.statut) ? 'Modifier' : 'Voir'}</Link>
                {['PUBLIE', 'ARCHIVE'].includes(q.statut) && <Link to={`/createur/quiz/${q.id}/statistiques`}>Rapport</Link>}
                {q.statut === 'PUBLIE' && <Link to={`/quiz/${q.id}`}>Fiche publique</Link>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
