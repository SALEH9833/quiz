import { Link, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { BadgeNiveau } from '../composants/BadgeNiveau.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { LienRetour } from '../composants/LienRetour.jsx'
import { Icone } from '../composants/Icone.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { PodiumJoueurs } from '../composants/PodiumJoueurs.jsx'
import { Annonce } from '../composants/Annonce.jsx'
import { formaterDate, formaterDuree, pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'
import { nomCategorie } from '../outils/categories.js'

// BF-P03 : la fiche ne montre AUCUNE question (le serveur ne les envoie pas avant la partie)
export function FicheQuiz() {
  const { id } = useParams()
  const fiche = useApi(`/quiz/${id}`)
  const classement = useApi(fiche.donnees ? `/quiz/${id}/classement` : null)

  if (fiche.chargement) return <Chargement />
  if (fiche.erreur?.statut === 404 || fiche.erreur?.statut === 400) {
    return (
      <section className="page page-centree">
        <span className="icone-tuile"><Icone nom="alerte" taille={28} /></span>
        <h1>{t('Quiz introuvable')}</h1>
        <p>{t('Ce quiz n’existe pas ou n’est plus publié.')}</p>
        <Link to="/" className="bouton bouton-pilule">{t('Voir les quiz')}</Link>
      </section>
    )
  }
  if (fiche.erreur) return <MessageErreur erreur={fiche.erreur} reessayer={fiche.recharger} />

  const quiz = fiche.donnees
  const lignes = classement.donnees?.classement ?? []
  return (
    <section className="fiche">
      <div className="fiche-grille">
        <div>
          <LienRetour to="/">{t('Tous les quiz')}</LienRetour>
          <h1 className="titre-geant titre-moyen" dir="auto">{quiz.titre}</h1>
          {quiz.description && <p className="introduction">{quiz.description}</p>}
          <dl className="faits faits-ligne">
            <div><dt>{t('Niveau')}</dt><dd><BadgeNiveau niveau={quiz.niveau} /></dd></div>
            <div><dt>{t('Questions')}</dt><dd>{quiz.nombreQuestions}</dd></div>
            <div><dt>{t('Durée maximale')}</dt><dd>{formaterDuree(quiz.dureeEstimeeSecondes)}</dd></div>
          </dl>
          <p className="meta">{t('Créé par')}{' '}<Link to={`/prof/${quiz.createur}`} className="lien-prof">{quiz.createur}</Link>{' '}{t('· publié le')}{' '}{formaterDate(quiz.publieLe)}</p>
        </div>

        <div className="plateau plateau-appel">
          <p className="plateau-categorie">{nomCategorie(quiz.categorie)}</p>
          <p className="plateau-question">{t('Comment ça se passe')}</p>
          <ul className="regles-plateau">
            <li><Icone nom="quiz" taille={18} /> {pluriel(quiz.nombreQuestions, 'question')}</li>
            <li><Icone nom="chrono" taille={18} /> {formaterDuree(quiz.dureeTotale)}{' '}{t('au maximum')}</li>
            <li><Icone nom="trophee" taille={18} />{' '}{t('jusqu’à {points} points', { points: quiz.nombreQuestions * 150 })}</li>
          </ul>
          <Link to={`/jouer/${quiz.id}`} className="bouton bouton-pilule bouton-citron bouton-grand">
            {t('Jouer')}{' '}<Icone nom="fleche" taille={18} />
          </Link>
        </div>
      </div>

      <Annonce />

      <section className="fiche-classement">
        <div className="titre-actions">
          <h2>{t('Meilleurs scores')}</h2>
          {lignes.length > 0 && <Link to={`/classement?quiz=${quiz.id}`} className="lien-fort">{t('Voir le classement complet')}</Link>}
        </div>
        {classement.chargement && <Chargement />}
        <MessageErreur erreur={classement.erreur} reessayer={classement.recharger} />
        {classement.donnees && (lignes.length === 0
          ? <p className="vide">{t('Personne n’est encore classé sur ce quiz.')}</p>
          : <PodiumJoueurs lignes={lignes} unite="pts" />)}
      </section>
    </section>
  )
}
