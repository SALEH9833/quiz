import { useState } from 'react'
import { api } from '../../api.js'
import { Chrono } from '../../composants/Chrono.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { Personnage } from '../../composants/Personnage.jsx'
import { estTapee } from '../../outils/statuts.js'
import { formaterNombre } from '../../outils/nombre.js'
import { variantes } from '../../outils/trous.js'

const LETTRES = 'ABCDEF'

// Chaque temps restant reçu du serveur (+10 s, reprise après pause) recrée le chrono : il se recale
function ChronoRecale({ restant, total }) {
  const [fin] = useState(() => Date.now() + restant * 1000)
  return <Chrono fin={fin} total={total} />
}

// Session en direct, côté professeur : la question de toute la classe, à projeter.
// Pendant la question, les bonnes réponses restent cachées (l'écran est vu par les élèves) ;
// ensuite : la bonne réponse et combien d'élèves ont choisi chaque réponse, puis le top 5.
export function QuestionDirect({ direct, session, agir, envoi }) {
  const { phase, question } = direct
  const devoile = phase !== 'QUESTION'
  const maxChoix = Math.max(1, ...question.reponses.map((r) => r.choisiePar ?? 0))
  const suivante = () => agir(() => api.post(`/createur/sessions/${session.id}/suivante`))
  // Piloté, correction affichée : passer directement à la question suivante, sans le classement
  const sauterClassement = () => agir(() => api.post(`/createur/sessions/${session.id}/suivante`, { sauterClassement: true }))
  const toutLeMonde = direct.actifs > 0 && direct.repondus >= direct.actifs
  const pilotageCorrection = phase === 'CORRECTION' && direct.pilote
  const sansChrono = direct.pilote && direct.chrono === null   // piloté sans chrono : la question attend la classe

  let bouton = 'Afficher la réponse'
  if (phase !== 'QUESTION') bouton = direct.derniere ? 'Terminer : podium final' : 'Question suivante'

  return (
    <section className={`carte direct-question direct-${phase.toLowerCase()}`} aria-label="Question en direct">
      <div className="direct-haut">
        <span className="plateau-etape">Question {direct.rang} / {direct.nombre}</span>
        <span className="direct-repondus"><Icone nom="participants" taille={16} /> {direct.repondus} / {direct.actifs} ont répondu</span>
      </div>

      {/* Piloté sans chrono : la question attend la classe (ou le professeur) */}
      {phase === 'QUESTION' && (direct.pause
        ? <p className="direct-pause"><Icone nom="pause" taille={18} /> En pause{sansChrono ? '' : ` · ${direct.tempsRestant} s restantes`}</p>
        : sansChrono ? null : <ChronoRecale key={`${direct.rang}-${direct.tempsRestant}`} restant={direct.tempsRestant} total={Math.max(direct.temps, direct.tempsRestant)} />)}

      {phase === 'CLASSEMENT' ? (
        <div className="direct-classement">
          <h2><Icone nom="trophee" taille={22} /> {direct.derniere ? 'Classement final' : 'Classement'}</h2>
          <ol>
            {(direct.classement ?? []).map((l) => (
              <li key={l.rang}>
                <span className="rang">{l.rang}</span>
                <Personnage graine={l.avatar} taille={34} nom={l.nom} />
                <strong>{l.nom}</strong>
                <span className="points">{l.score}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <>
          <h2 className="direct-enonce" dir="auto">{question.enonce}</h2>
          {question.extraitCode && <pre className="code"><code>{question.extraitCode}</code></pre>}
          {question.image && <img className="illustration" src={question.image} alt="" />}
          {question.type === 'TROUS' && !devoile && (
            <p className="direct-consigne-courte">Les élèves complètent les trous sur leur téléphone.</p>
          )}
          {question.type === 'TROUS' && devoile && (
            <p className="direct-consigne-courte">Les mots attendus, et combien d’élèves ont trouvé chacun :</p>
          )}
          {question.type === 'SONDAGE' && devoile && (
            <p className="direct-consigne-courte">Résultats du sondage (pas de bonne réponse) :</p>
          )}
          {estTapee(question.type) && !devoile && (
            <p className="direct-consigne-courte">Les élèves tapent leur réponse sur leur téléphone.</p>
          )}
          {question.type === 'REPONSE_COURTE' && devoile && (
            <p className="direct-consigne-courte">Réponses acceptées, et combien d’élèves les ont trouvées :</p>
          )}
          {question.type === 'ORDRE' && !devoile && (
            <p className="direct-consigne-courte">Les élèves remettent ces éléments dans l’ordre sur leur téléphone.</p>
          )}
          {question.type === 'ORDRE' && devoile && (
            <p className="direct-consigne-courte">Le bon ordre : {direct.justes ?? 0} élève{(direct.justes ?? 0) > 1 ? 's l’ont' : ' l’a'} trouvé.</p>
          )}
          {question.type === 'NUMERIQUE' && devoile && (
            <p className="direct-consigne-courte">Réponse attendue, et combien d’élèves l’ont trouvée :</p>
          )}
          <ul className="direct-reponses">
            {question.reponses.map((r, i) => (
              <li key={r.id} className={devoile && question.type !== 'SONDAGE' ? (r.estCorrecte ? 'est-juste' : 'est-eteinte') : ''}>
                <span className="lettre-mini">{question.type === 'TROUS' ? i + 1 : question.type === 'SONDAGE' ? LETTRES[i] : question.type === 'ORDRE' ? (devoile ? i + 1 : '•') : devoile && r.estCorrecte ? <Icone nom="juste" taille={14} /> : LETTRES[i]}</span>
                <span className="direct-texte" dir="auto">{question.type === 'NUMERIQUE' ? formaterNombre(r.texte, question.marge) : question.type === 'TROUS' ? variantes(r.texte) : r.texte}</span>
                {devoile && question.type !== 'ORDRE' && (
                  <span className="direct-barre" aria-label={`${r.choisiePar} élève(s)`}>
                    <span style={{ width: `${(r.choisiePar / maxChoix) * 100}%` }} />
                    <b>{r.choisiePar}</b>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {devoile && question.explication && <p className="direct-explication" dir="auto">{question.explication}</p>}
        </>
      )}

      {/* Le système a vu que toute la classe a répondu : inutile de demander aux élèves */}
      {pilotageCorrection && toutLeMonde && (
        <p className="direct-tous" role="status"><Icone nom="juste" taille={18} /> Tout le monde a répondu : vous pouvez passer à la suite.</p>
      )}

      <div className="direct-actions">
        {pilotageCorrection ? (
          <>
            <button type="button" className="bouton bouton-pilule bouton-citron" disabled={envoi || direct.pause} onClick={sauterClassement}>
              <Icone nom="fleche" taille={16} /> {direct.derniere ? 'Terminer : podium final' : 'Question suivante'}
            </button>
            <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={envoi || direct.pause} onClick={suivante}>
              <Icone nom="trophee" taille={16} /> Afficher le classement
            </button>
          </>
        ) : (
          <button type="button" className="bouton bouton-pilule bouton-citron" disabled={envoi || direct.pause} onClick={suivante}>
            <Icone nom={phase === 'QUESTION' ? 'juste' : 'fleche'} taille={16} /> {bouton}
          </button>
        )}
        {direct.prochaineEtape !== null && !direct.pause && (
          <span className="aide">
            {phase === 'CORRECTION' ? 'Classement' : direct.derniere ? 'Podium final' : 'Question suivante'} dans {direct.prochaineEtape} s
          </span>
        )}
        {direct.pilote && phase === 'CLASSEMENT' && !direct.pause && (
          <span className="aide">Vous pilotez : la salle attend que vous passiez à la suite.</span>
        )}
        {phase === 'QUESTION' && !direct.pause && (
          <span className="aide">{sansChrono
            ? 'Pas de chrono : la réponse s’affiche quand toute la classe a répondu, ou quand vous cliquez sur « Afficher la réponse ».'
            : direct.pilote
            ? 'La réponse s’affiche à la fin du chrono, quand toute la classe a répondu, ou quand vous cliquez sur « Afficher la réponse ». « +10 s » si la classe a besoin de plus de temps.'
            : 'La réponse s’affiche quand le temps est écoulé ou que tout le monde a répondu.'}</span>
        )}
      </div>
    </section>
  )
}
