import { Link, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { Icone } from '../composants/Icone.jsx'
import { formaterDuree } from '../outils/format.js'
import { t } from '../outils/langue.js'

// La page publique d'un score partagé (BF-P07) : jamais d'e-mail, seulement le pseudo (RG-15)
export function Partage() {
  const { jeton } = useParams()
  const { donnees: p, erreur, chargement, recharger } = useApi(`/partages/${jeton}`)

  if (chargement) return <Chargement />
  if (erreur?.statut === 404) {
    return (
      <section className="page">
        <h1>{t('Partage introuvable')}</h1>
        <p>{t('Ce lien n’existe pas ou plus.')}</p>
        <Link to="/">{t('Voir les quiz')}</Link>
      </section>
    )
  }
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />

  return (
    <section className="page-resultat">
      <div className="plateau plateau-bilan">
        <p className="plateau-categorie">{t('Score partagé')}</p>
        <p className="bilan-message">{p.joueur}</p>
        <p className="bilan-score">{p.score}<small>{' '}{t('points')}</small></p>
        <p className="bilan-detail">{t('au quiz « {quiz} » · {bonnes} / {total} bonnes réponses', { quiz: p.quiz, bonnes: p.bonnesReponses, total: p.nombreQuestions })} · {formaterDuree(p.dureeSecondes)}</p>
        <div className="plateau-actions">
          <Link to={`/quiz/${p.quizId}`} className="bouton bouton-pilule bouton-citron bouton-grand">{t('Jouer ce quiz')}{' '}<Icone nom="fleche" taille={18} /></Link>
        </div>
      </div>
    </section>
  )
}
