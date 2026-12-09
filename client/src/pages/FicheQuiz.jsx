import { Link, useParams } from 'react-router'
import { useApi } from '../hooks/useApi.js'
import { BadgeNiveau } from '../composants/BadgeNiveau.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { TableauClassement } from '../composants/TableauClassement.jsx'
import { formaterDate, formaterDuree, pluriel } from '../outils/format.js'

// BF-P03 : la fiche ne montre AUCUNE question (le serveur ne les envoie pas avant la partie)
export function FicheQuiz() {
  const { id } = useParams()
  const fiche = useApi(`/quiz/${id}`)
  const classement = useApi(fiche.donnees ? `/quiz/${id}/classement` : null)

  if (fiche.chargement) return <Chargement />
  if (fiche.erreur?.statut === 404 || fiche.erreur?.statut === 400) {
    return (
      <section className="page">
        <h1>Quiz introuvable</h1>
        <p>Ce quiz n’existe pas ou n’est plus publié.</p>
        <Link to="/">Voir les quiz</Link>
      </section>
    )
  }
  if (fiche.erreur) return <MessageErreur erreur={fiche.erreur} reessayer={fiche.recharger} />

  const quiz = fiche.donnees
  return (
    <section className="page">
      <p className="fil"><Link to="/">Les quiz</Link> › <Link to={`/?categorie=${quiz.categorieId}`}>{quiz.categorie}</Link></p>
      <h1>{quiz.titre}</h1>
      {quiz.description && <p className="introduction">{quiz.description}</p>}

      <dl className="infos">
        <div><dt>Niveau</dt><dd><BadgeNiveau niveau={quiz.niveau} /></dd></div>
        <div><dt>Questions</dt><dd>{quiz.nombreQuestions}</dd></div>
        <div><dt>Par question</dt><dd>{formaterDuree(quiz.tempsParQuestion)}</dd></div>
        <div><dt>Durée maximale</dt><dd>{formaterDuree(quiz.dureeEstimeeSecondes)}</dd></div>
      </dl>
      <p className="meta">Créé par {quiz.createur} · publié le {formaterDate(quiz.publieLe)}</p>

      <div className="carte appel">
        <p>
          {pluriel(quiz.nombreQuestions, 'question')}, {formaterDuree(quiz.tempsParQuestion)} pour chacune.
          Plus vous répondez vite, plus vous gagnez de points.
        </p>
        <Link to={`/jouer/${quiz.id}`} className="bouton bouton-grand">Jouer</Link>
      </div>

      <h2>Classement</h2>
      {classement.chargement && <Chargement />}
      <MessageErreur erreur={classement.erreur} reessayer={classement.recharger} />
      {classement.donnees && <TableauClassement lignes={classement.donnees.classement} derniereColonne="duree" />}
    </section>
  )
}
