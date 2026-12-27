import { useState } from 'react'
import { Chrono } from '../../composants/Chrono.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { Personnage } from '../../composants/Personnage.jsx'
import { estTapee } from '../../outils/statuts.js'
import { formaterNombre } from '../../outils/nombre.js'
import { variantes } from '../../outils/trous.js'
import { etapesDirect } from '../../outils/etapesDirect.js'
import { formaterDuree } from '../../outils/format.js'
import { ImageReponse, TexteMath } from '../../composants/TexteMath.jsx'
import { t, pluriel } from '../../outils/langue.js'

const LETTRES = 'ABCDEF'

// Chaque temps restant reçu du serveur (+10 s, reprise après pause) recrée le chrono : il se recale
function ChronoRecale({ restant, total }) {
  const [fin] = useState(() => Date.now() + restant * 1000)
  return <Chrono fin={fin} total={total} />
}

// Session en direct, côté professeur : la question de toute la classe, à projeter.
// Pendant la question, les bonnes réponses restent cachées (l'écran est vu par les élèves) ;
// ensuite : la bonne réponse et combien d'élèves ont choisi chaque réponse, puis le top 5.
export function QuestionDirect({ direct, session, agir, envoi, actions = true }) {
  const { phase, question } = direct
  const devoile = phase !== 'QUESTION'
  const maxChoix = Math.max(1, ...question.reponses.map((r) => r.choisiePar ?? 0))
  const toutLeMonde = direct.actifs > 0 && direct.repondus >= direct.actifs
  const pilotageCorrection = phase === 'CORRECTION' && direct.pilote
  const sansChrono = direct.pilote && direct.chrono === null   // piloté sans chrono : la question attend la classe
  const { principal, classement } = etapesDirect(direct, session, agir)

  return (
    <section className={`carte direct-question direct-${phase.toLowerCase()}`} aria-label={t('Question en direct')}>
      <div className="direct-haut">
        <span className="plateau-etape">{t('Question')}{' '}{direct.rang} / {direct.nombre}</span>
        <span className="direct-repondus"><Icone nom="participants" taille={16} /> {direct.repondus} / {direct.actifs}{' '}{t('ont répondu')}</span>
      </div>

      {/* Piloté sans chrono : la question attend la classe (ou le professeur) */}
      {phase === 'QUESTION' && (direct.pause
        ? <p className="direct-pause"><Icone nom="pause" taille={18} />{' '}{t('En pause')}{sansChrono ? '' : ` · ${formaterDuree(direct.tempsRestant)} restantes`}</p>
        : sansChrono ? null : <ChronoRecale key={`${direct.rang}-${direct.tempsRestant}`} restant={direct.tempsRestant} total={Math.max(direct.temps, direct.tempsRestant)} />)}

      {phase === 'CLASSEMENT' ? (
        <div className="direct-classement">
          <h2><Icone nom="trophee" taille={22} /> {direct.derniere ? t('Classement final') : t('Classement')}</h2>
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
          {/* Les images d'abord (celle de tout le quiz, puis celle de la question), ensuite l'énoncé et les réponses */}
          {session?.image && <img className="illustration illustration-quiz" src={session.image} alt="" />}
          {question.image && <img className="illustration" src={question.image} alt="" />}
          <TexteMath as="h2" className="direct-enonce" dir="auto" texte={question.enonce} />
          {question.extraitCode && <pre className="code"><code>{question.extraitCode}</code></pre>}
          {question.type === 'TROUS' && !devoile && (
            <p className="direct-consigne-courte">{t('Les élèves complètent les trous sur leur téléphone.')}</p>
          )}
          {question.type === 'TROUS' && devoile && (
            <p className="direct-consigne-courte">{t('Les mots attendus, et combien d’élèves ont trouvé chacun :')}</p>
          )}
          {question.type === 'SONDAGE' && devoile && (
            <p className="direct-consigne-courte">{t('Résultats du sondage (pas de bonne réponse) :')}</p>
          )}
          {estTapee(question.type) && !devoile && (
            <p className="direct-consigne-courte">{t('Les élèves tapent leur réponse sur leur téléphone.')}</p>
          )}
          {question.type === 'REPONSE_COURTE' && devoile && (
            <p className="direct-consigne-courte">{t('Réponses acceptées, et combien d’élèves les ont trouvées :')}</p>
          )}
          {question.type === 'ORDRE' && !devoile && (
            <p className="direct-consigne-courte">{t('Les élèves remettent ces éléments dans l’ordre sur leur téléphone.')}</p>
          )}
          {question.type === 'ORDRE' && devoile && (
            <p className="direct-consigne-courte">{t('Le bon ordre :')}{' '}{pluriel(direct.justes ?? 0, 'élève l’a trouvé.', 'élèves l’ont trouvé.')}</p>
          )}
          {question.type === 'NUMERIQUE' && devoile && (
            <p className="direct-consigne-courte">{t('Réponse attendue, et combien d’élèves l’ont trouvée :')}</p>
          )}
          <ul className="direct-reponses">
            {question.reponses.map((r, i) => (
              <li key={r.id} className={devoile && question.type !== 'SONDAGE' ? (r.estCorrecte ? 'est-juste' : 'est-eteinte') : ''}>
                <span className="lettre-mini">{question.type === 'TROUS' ? i + 1 : question.type === 'SONDAGE' ? LETTRES[i] : question.type === 'ORDRE' ? (devoile ? i + 1 : '•') : devoile && r.estCorrecte ? <Icone nom="juste" taille={14} /> : LETTRES[i]}</span>
                <span className="direct-texte" dir="auto"><ImageReponse src={r.image} />{question.type === 'NUMERIQUE' ? formaterNombre(r.texte, question.marge) : question.type === 'TROUS' ? variantes(r.texte) : <TexteMath texte={r.texte} />}</span>
                {devoile && question.type !== 'ORDRE' && (
                  <span className="direct-barre" aria-label={t('{choisiePar} élève(s)', { choisiePar: r.choisiePar })}>
                    <span style={{ width: `${(r.choisiePar / maxChoix) * 100}%` }} />
                    <b>{r.choisiePar}</b>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {devoile && question.explication && <TexteMath as="p" className="direct-explication" dir="auto" texte={question.explication} />}
        </>
      )}

      {/* Le système a vu que toute la classe a répondu : inutile de demander aux élèves */}
      {pilotageCorrection && toutLeMonde && (
        <p className="direct-tous" role="status"><Icone nom="juste" taille={18} />{' '}{t('Tout le monde a répondu : vous pouvez passer à la suite.')}</p>
      )}

      {actions && <div className="direct-actions">
        <button type="button" className="bouton bouton-pilule bouton-citron" disabled={envoi || direct.pause} onClick={principal.agir}>
          <Icone nom={principal.icone} taille={16} /> {principal.libelle}
        </button>
        {classement && (
          <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={envoi || direct.pause} onClick={classement.agir}>
            <Icone nom={classement.icone} taille={16} /> {classement.libelle}
          </button>
        )}
        {direct.prochaineEtape !== null && !direct.pause && (
          <span className="aide">
            {phase === 'CORRECTION' ? t('Classement') : direct.derniere ? t('Podium final') : t('Question suivante')}{' '}{t('dans {s} s', { s: direct.prochaineEtape })}
          </span>
        )}
        {direct.pilote && phase === 'CLASSEMENT' && !direct.pause && (
          <span className="aide">{t('Vous pilotez : la salle attend que vous passiez à la suite.')}</span>
        )}
        {phase === 'QUESTION' && !direct.pause && (
          <span className="aide">{sansChrono
            ? t('Pas de chrono : la réponse s’affiche quand toute la classe a répondu, ou quand vous cliquez sur « Afficher la réponse ».')
            : direct.pilote
            ? t('La réponse s’affiche à la fin du chrono, quand toute la classe a répondu, ou quand vous cliquez sur « Afficher la réponse ». « +10 s » si la classe a besoin de plus de temps.')
            : t('La réponse s’affiche quand le temps est écoulé ou que tout le monde a répondu.')}</span>
        )}
      </div>}
    </section>
  )
}
