import { useEffect, useEffectEvent, useState } from 'react'
import { api } from '../api.js'
import { Chrono } from './Chrono.jsx'
import { Icone } from './Icone.jsx'
import { MessageErreur } from './MessageErreur.jsx'

// Le plateau de jeu : une question, son chrono, ses réponses. Sert au quiz ET à l'examen.
// Jamais de correction pendant la partie (un voisin pourrait lire l'écran) : elle est sur la page de résultat.
// examen = true : pas de score non plus (le serveur n'envoie rien), et pas de correction à la fin.
// surFin(reponse) : la dernière réponse est envoyée ; surErreur(err) : renvoie true si l'appelant s'en charge.
export function JeuQuestions({ partieId, depart, resynchroniser, surFin, surErreur, examen = false }) {
  const { quiz } = depart
  const [question, setQuestion] = useState(depart.question)
  // Le moment où le temps est écoulé, d'après ce que le serveur nous a dit
  const [fin, setFin] = useState(() => Date.now() + depart.tempsRestant * 1000)
  const [score, setScore] = useState(depart.score ?? 0)
  const [choix, setChoix] = useState([])               // réponses cochées (QCM multiple)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)

  async function repondre(reponseIds) {
    if (envoi) return
    setEnvoi(true)
    setErreur(null)
    try {
      const r = await api.post(`/parties/${partieId}/reponses`, { questionId: question.id, reponseIds })
      if (r.terminee) {
        surFin(r)
        return
      }
      // Le chrono de la question suivante tourne déjà côté serveur : on l'affiche tout de suite
      if (!examen) setScore(r.score)
      setQuestion(r.questionSuivante)
      setFin(Date.now() + r.tempsRestant * 1000)
      setChoix([])
    } catch (err) {
      if (surErreur?.(err)) return
      // 409 « pas la question en cours » : un autre onglet a avancé → on se recale sur le serveur
      if (err.statut === 409 && resynchroniser) resynchroniser()
      else setErreur(err)
    } finally {
      setEnvoi(false)
    }
  }

  // Temps écoulé : on envoie ce qui est coché (le serveur appliquera RG-12)
  const tempsEcoule = useEffectEvent(() => repondre(choix))
  useEffect(() => {
    const minuteur = setTimeout(tempsEcoule, Math.max(0, fin - Date.now()))
    return () => clearTimeout(minuteur)
  }, [fin])

  const multiple = question.type === 'QCM_MULTIPLE'
  function basculer(id) {
    setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  }

  return (
    <section className="partie">
      <MessageErreur erreur={erreur} />

      <article className="plateau plateau-partie">
        <div className="plateau-haut">
          <span className="plateau-etape">{quiz.titre} · Question {question.position} / {question.nombreQuestions}</span>
          {examen
            ? <span className="plateau-score plateau-surveille"><Icone nom="surveille" taille={14} /> Surveillé</span>
            : <span className="plateau-score">{score} <small>pts</small></span>}
        </div>
        <div className="plateau-progression" aria-hidden="true">
          {Array.from({ length: question.nombreQuestions }, (_, i) => (
            <i key={i} className={i + 1 < question.position ? 'faite' : i + 1 === question.position ? 'en-cours-plein' : ''} />
          ))}
        </div>
        <Chrono fin={fin} total={quiz.tempsParQuestion} />

        <h1 className="plateau-question">{question.enonce}</h1>
        {question.extraitCode && <pre className="code code-sombre"><code>{question.extraitCode}</code></pre>}
        {question.image && <img className="illustration" src={question.image} alt="" />}
        {multiple && <p className="consigne">Plusieurs bonnes réponses : sélectionnez-les toutes, puis validez.</p>}

        <div className="plateau-reponses">
          {question.reponses.map((r, i) => {
            const cochee = choix.includes(r.id)
            return (
              <button
                key={r.id}
                type="button"
                className={`case-reponse${cochee ? ' allumee' : ''}`}
                aria-pressed={multiple ? cochee : undefined}
                disabled={envoi}
                onClick={() => (multiple ? basculer(r.id) : repondre([r.id]))}
              >
                <span className="lettre">{multiple && cochee ? <Icone nom="juste" taille={16} /> : 'ABCDEF'[i]}</span>
                {r.texte}
              </button>
            )
          })}
        </div>

        {multiple && (
          <button type="button" className="bouton bouton-pilule bouton-citron bouton-valider" disabled={envoi || choix.length === 0} onClick={() => repondre(choix)}>
            Valider ma réponse
          </button>
        )}
      </article>
    </section>
  )
}
