import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { BarreReussite } from '../composants/BarreReussite.jsx'
import { Chargement } from '../composants/Chargement.jsx'
import { PodiumJoueurs, Rang } from '../composants/PodiumJoueurs.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { TableTriable } from '../composants/TableTriable.jsx'
import { Annonce } from '../composants/Annonce.jsx'
import { formaterDateCourte, formaterDuree } from '../outils/format.js'
import { t } from '../outils/langue.js'

// BF-P08 : le classement général, ou celui d'un quiz ; podium, puis tableau triable
export function Classement() {
  const [url, setUrl] = useSearchParams()
  const quizId = url.get('quiz')
  const quiz = useTousLesQuiz()
  const general = useApi(quizId ? null : '/classement')
  const parQuiz = useApi(quizId ? `/quiz/${quizId}/classement` : null)
  const actif = quizId ? parQuiz : general
  const lignes = quizId ? parQuiz.donnees?.classement : general.donnees

  const colonnes = quizId ? [
    { cle: 'rang', titre: t('Rang'), rendu: (l) => <Rang n={l.rang} /> },
    { cle: 'pseudo', titre: t('Joueur'), rendu: (l) => <strong className="joueur">{l.pseudo}</strong> },
    { cle: 'score', titre: t('Score'), nombre: true, rendu: (l) => <strong>{l.score}</strong> },
    { cle: 'reussite', titre: t('Réussite'), nombre: true, valeur: (l) => l.bonnesReponses / (l.nombreQuestions || 1),
      rendu: (l) => <BarreReussite bonnes={l.bonnesReponses} total={l.nombreQuestions} /> },
    { cle: 'dureeSecondes', titre: t('Durée'), nombre: true, rendu: (l) => formaterDuree(l.dureeSecondes) },
    { cle: 'termineeLe', titre: t('Date'), nombre: true, valeur: (l) => new Date(l.termineeLe).getTime(), rendu: (l) => formaterDateCourte(l.termineeLe) },
  ] : [
    { cle: 'rang', titre: t('Rang'), rendu: (l) => <Rang n={l.rang} /> },
    { cle: 'pseudo', titre: t('Joueur'), rendu: (l) => <strong className="joueur">{l.pseudo}</strong> },
    { cle: 'score', titre: t('Score total'), nombre: true, rendu: (l) => <strong>{l.score}</strong> },
    { cle: 'quizJoues', titre: t('Quiz joués'), nombre: true },
  ]

  return (
    <section className="page-classement">
      <div className="classement-entete">
        <h1 className="titre-geant titre-moyen">{t('Classements')}</h1>
        <p className="introduction">
          {quizId
            ? t('Le meilleur score de chaque joueur sur ce quiz. À égalité, le plus rapide passe devant.')
            : t('Votre meilleur score sur chaque quiz, additionné. Les invités n’y figurent pas.')}
        </p>
      </div>

      <div className="filtres-boutons onglets-quiz" role="tablist" aria-label={t('Choisir un classement')}>
        <button type="button" role="tab" aria-selected={!quizId} className={`pastille-bouton${!quizId ? ' actif' : ''}`} onClick={() => setUrl({})}>
          {t('Général')}
        </button>
        {quiz.map((q) => (
          <button key={q.id} type="button" role="tab" aria-selected={q.id === quizId}
            className={`pastille-bouton${q.id === quizId ? ' actif' : ''}`} onClick={() => setUrl({ quiz: q.id })}>
            {q.titre}
          </button>
        ))}
      </div>

      {actif.chargement && <Chargement />}
      <MessageErreur erreur={actif.erreur} reessayer={actif.recharger} />
      {lignes && (lignes.length === 0 ? (
        <div className="carte vide-classement">
          <p>{t('Personne n’est encore classé')}{' '}{quizId ? t('sur ce quiz') : ''}{t('. Seules les parties jouées avec un compte sont classées.')}</p>
          <Link to={quizId ? `/jouer/${quizId}` : '/'} className="bouton bouton-pilule">{quizId ? t('Jouer à ce quiz') : t('Choisir un quiz')}</Link>
        </div>
      ) : (
        <>
          <PodiumJoueurs lignes={lignes} unite={quizId ? 'pts' : 'pts au total'} />
          <TableTriable key={quizId ?? 'general'} colonnes={colonnes} lignes={lignes} cleLigne={(l) => l.pseudo}
            triInitial={{ cle: 'rang', sens: 'asc' }} />
          <Annonce />
        </>
      ))}
    </section>
  )
}

// Tous les quiz publiés (le catalogue est paginé par 12 : on lit toutes les pages)
function useTousLesQuiz() {
  const [quiz, setQuiz] = useState([])
  useEffect(() => {
    let annule = false
    async function charger() {
      const tous = []
      for (let page = 1; page <= 20; page += 1) {
        const r = await api.get(`/quiz?page=${page}`)
        tous.push(...r.quiz)
        if (page >= r.pages) break
      }
      if (!annule) setQuiz(tous)
    }
    charger().catch(() => {})
    return () => { annule = true }
  }, [])
  return quiz
}
