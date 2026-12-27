import { useApi } from '../../hooks/useApi.js'
import { Icone } from '../../composants/Icone.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ListeParties } from '../../composants/ListeParties.jsx'
import { formaterDuree } from '../../outils/format.js'
import { t, pluriel } from '../../outils/langue.js'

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
    [t('Parties terminées'), s.parties],
    [t('Joueurs inscrits'), s.joueurs],
    [t('En invité'), s.partiesInvites],
    [t('Score moyen'), s.scoreMoyen],
    [t('Meilleur score'), s.meilleurScore],
    [t('Durée moyenne'), formaterDuree(s.dureeMoyenneSecondes)],
  ]

  return (
    <>
      <div className="cartes-chiffres">
        {chiffres.map(([libelle, valeur]) => (
          <div key={libelle} className="carte-chiffre"><span>{libelle}</span><strong>{valeur}</strong></div>
        ))}
      </div>

      <section className="carte">
        <h2 className="titre-carte">{t('Les joueurs')}{filtres && <small className="titre-filtre">{' '}{t('· filtrés')}</small>}</h2>
        <ListeParties parties={parties.donnees.parties} titreQuiz={titreQuiz} />
      </section>

      {s.parties > 0 && <ARetravailler questions={s.questions} />}

      <div className="rapport-grille">
        <section className="carte">
          <h2 className="titre-carte">{t('Réussite par question')}</h2>
          {s.parties === 0 ? <p className="vide">{t('Pas encore de réponses.')}</p> : (
            <>
              <p className="aide">{t('Touchez une question pour voir ce que les élèves ont répondu.')}</p>
              <ol className="taux">
                {s.questions.map((q) => (
                  <li key={q.id}>
                    <details className="taux-detail">
                      <summary>
                        <div className="taux-texte"><span dir="auto">{q.ordre}. {q.enonce}</span><strong>{q.type === 'SONDAGE' ? t('sondage') : `${q.tauxReussite} %`}</strong></div>
                        {q.type !== 'SONDAGE' && (
                          <div className="taux-barre" role="img" aria-label={t('{tauxReussite} % de bonnes réponses sur {reponses}', { tauxReussite: q.tauxReussite, reponses: q.reponses })}>
                            <div className={`taux-remplissage${q.tauxReussite < 40 ? ' taux-faible' : ''}`} style={{ width: `${q.tauxReussite}%` }} />
                          </div>
                        )}
                      </summary>
                      <DetailQuestion q={q} />
                    </details>
                  </li>
                ))}
              </ol>
            </>
          )}
          {s.questions.some((q) => q.reponses > 0 && q.tauxReussite < 40 && q.type !== 'SONDAGE') && (
            <p className="aide">{t('En brique : moins de 40 % de réussite. La question est peut-être ambiguë ou trop difficile.')}</p>
          )}
        </section>
      </div>
    </>
  )
}

const pourcent = (n, total) => (total ? Math.round((100 * n) / total) : 0)

// L'erreur la plus fréquente d'une question : la mauvaise réponse la plus choisie, ou la plus tapée
function erreurPrincipale(q) {
  const mauvaise = (q.choix ?? []).filter((c) => !c.correcte && c.choisie > 0).sort((a, b) => b.choisie - a.choisie)[0]
  if (mauvaise) return { texte: mauvaise.texte || 'une image', nombre: mauvaise.choisie }
  const tapee = q.erreursSaisies?.[0]
  if (tapee) return { texte: tapee.texte, nombre: tapee.nombre }
  if (q.sansReponse > 0) return { texte: null, nombre: q.sansReponse }
  return null
}

// Les 3 questions les plus ratées, avec l'erreur que font le plus les élèves : ce qu'il faut réexpliquer
function ARetravailler({ questions }) {
  const ratees = questions.filter((q) => q.type !== 'SONDAGE' && q.reponses > 0 && q.tauxReussite < 70)
    .sort((a, b) => a.tauxReussite - b.tauxReussite).slice(0, 3)
  return (
    <section className="carte a-retravailler">
      <h2 className="titre-carte"><Icone nom="alerte" taille={18} />{' '}{t('À retravailler')}</h2>
      {ratees.length === 0 ? <p className="vide">{t('Toutes les questions sont réussies par au moins 70 % des élèves. Bravo à votre classe !')}</p> : (
        <ul>
          {ratees.map((q) => {
            const e = erreurPrincipale(q)
            return (
              <li key={q.id}>
                <p className="a-retravailler-question" dir="auto"><strong>{t('Question')}{' '}{q.ordre} : {q.enonce}</strong> <span className="badge-taux">{q.tauxReussite}{' '}{t('% de réussite')}</span></p>
                {e && (e.texte === null
                  ? <p className="aide">{pourcent(e.nombre, q.reponses)}{' '}{t('% n’ont pas répondu à temps : la question est peut-être trop longue pour le chrono.')}</p>
                  : <p className="aide" dir="auto">{t('Erreur la plus fréquente :')}{' '}<strong>« {e.texte} »</strong>{t(', pour')}{' '}{pourcent(e.nombre, q.reponses)}{' '}{t('% des élèves (')}{e.nombre}).</p>)}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// Ce que les élèves ont répondu à une question : chaque réponse et sa part, ou les erreurs tapées
function DetailQuestion({ q }) {
  if (q.reponses === 0) return <p className="vide">{t('Personne n’a encore répondu.')}</p>
  return (
    <div className="detail-question">
      {q.choix && (
        <ul className="repartition">
          {q.choix.map((c) => (
            <li key={c.id} className={c.correcte ? 'juste' : ''}>
              <span className="repartition-texte" dir="auto">
                {c.correcte && <Icone nom="juste" taille={14} />} {c.texte || (c.image ? t('Image') : '')}
              </span>
              <span className="repartition-barre"><span style={{ width: `${pourcent(c.choisie, q.reponses)}%` }} /></span>
              <span className="repartition-nombre">{pourcent(c.choisie, q.reponses)} % <small>({c.choisie})</small></span>
            </li>
          ))}
        </ul>
      )}
      {q.erreursSaisies && (
        <>
          <p className="aide">{t('Mauvaises réponses les plus tapées :')}</p>
          <ul className="erreurs-tapees">
            {q.erreursSaisies.map((e) => <li key={e.texte} dir="auto"><code>{e.texte}</code>{' '}{t('×')}{' '}{e.nombre}</li>)}
          </ul>
        </>
      )}
      {q.sansReponse > 0 && <p className="aide">{pluriel(q.sansReponse, 'élève n’a rien répondu avant la fin du chrono.', 'élèves n’ont rien répondu avant la fin du chrono.')}</p>}
      {q.type === 'QCM_MULTIPLE' && <p className="aide">{t('Plusieurs réponses à cocher : les pourcentages ne font pas 100 %.')}</p>}
    </div>
  )
}
