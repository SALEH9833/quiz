import { useContext, useId, useState } from 'react'
import { ContexteTests, cleQuestion, lireQuestion, trouJuste } from '../outils/questionCours.js'
import { Icone } from './Icone.jsx'
import { t } from '../outils/langue.js'

// Un petit test dans le cours : choisir ou compléter, « Vérifier », et la réponse tout de suite (voir questionCours.js)
export function QuestionCours({ titre, texte, enLigne }) {
  const q = lireQuestion(titre, texte)
  const cle = cleQuestion(titre, texte)
  const tests = useContext(ContexteTests)
  const nom = useId()
  const [choix, setChoix] = useState([])
  const [trous, setTrous] = useState({})
  const [verdict, setVerdict] = useState(null)           // null, 'juste', 'faux' ou 'revele'
  const dejaReussie = tests?.reussis.includes(cle)

  if (q.genre === 'invalide') {
    return <p className="alerte alerte-erreur">{t('Test mal écrit : il faut au moins deux réponses « - [ ] » dont une bonne « - [x] », ou un trou [[réponse]].')}</p>
  }

  const nombreTrous = q.genre === 'trous' ? q.morceaux.filter((m) => m.trou).length : 0
  const rempli = q.genre === 'trous' ? Object.values(trous).filter((tx) => tx.trim()).length === nombreTrous : choix.length > 0

  function verifier() {
    let juste
    if (q.genre === 'trous') {
      let i = 0
      juste = q.morceaux.every((m) => !m.trou || trouJuste(trous[i++] ?? '', m.trou))
    } else {
      const bonnes = q.options.map((o, i) => (o.juste ? i : -1)).filter((i) => i >= 0)
      juste = bonnes.length === choix.length && bonnes.every((i) => choix.includes(i))
    }
    setVerdict(juste ? 'juste' : 'faux')
    if (juste) tests?.marquer(cle)
  }
  const recommencer = () => { setVerdict(null); setChoix([]); setTrous({}) }
  const fige = verdict !== null

  let indexTrou = 0
  return (
    <section className={`test-cours${verdict ? ` test-${verdict}` : ''}`} aria-label={t('Testez-vous')}>
      <p className="test-entete">
        <Icone nom="eclair" taille={16} />{' '}{t('Testez-vous')}
        {dejaReussie && !verdict && <span className="test-deja"><Icone nom="juste" taille={14} />{' '}{t('déjà réussi')}</span>}
      </p>
      {q.question && <p className="test-question" dir="auto">{enLigne(q.question, 'q')}</p>}

      {q.genre === 'trous' ? (
        <pre className="test-trous" dir="ltr">
          {q.morceaux.map((m, i) => {
            if (!m.trou) return <span key={i}>{m.texte}</span>
            const n = indexTrou++
            const valeur = verdict === 'revele' ? m.trou[0] : trous[n] ?? ''
            const bon = fige && verdict !== 'revele' ? trouJuste(trous[n] ?? '', m.trou) : null
            return (
              <input key={i} className={`test-trou${bon === true ? ' bon' : bon === false ? ' mauvais' : ''}`} value={valeur} disabled={fige}
                aria-label={`Trou ${n + 1}`} autoCapitalize="off" autoCorrect="off" spellCheck={false}
                size={Math.max(4, ...m.trou.map((r) => r.length)) + 1}
                onChange={(e) => setTrous((tx) => ({ ...tx, [n]: e.target.value }))}
                onKeyDown={(e) => { if (e.key === 'Enter' && rempli && !fige) verifier() }} />
            )
          })}
        </pre>
      ) : (
        <div className="test-options" role={q.genre === 'une' ? 'radiogroup' : 'group'}>
          {q.options.map((o, i) => {
            const coche = verdict === 'revele' ? o.juste : choix.includes(i)
            const etat = fige && (o.juste ? 'bon' : coche ? 'mauvais' : '')
            return (
              <label key={i} className={`test-option${coche ? ' coche' : ''}${etat ? ` ${etat}` : ''}`}>
                <input type={q.genre === 'une' ? 'radio' : 'checkbox'} name={nom} checked={coche} disabled={fige}
                  onChange={() => setChoix((c) => (q.genre === 'une' ? [i] : c.includes(i) ? c.filter((x) => x !== i) : [...c, i]))} />
                <span dir="auto">{enLigne(o.texte, `o${i}`)}</span>
              </label>
            )
          })}
          {q.genre === 'plusieurs' && !fige && <small className="aide">{t('Plusieurs réponses sont justes : cochez-les toutes.')}</small>}
        </div>
      )}

      <div className="test-actions">
        {!fige && <button type="button" className="bouton bouton-pilule bouton-petit" disabled={!rempli} onClick={verifier}>{t('Vérifier')}</button>}
        {verdict === 'faux' && (
          <>
            <button type="button" className="bouton bouton-pilule bouton-secondaire bouton-petit" onClick={recommencer}><Icone nom="rejouer" taille={14} />{' '}{t('Réessayer')}</button>
            <button type="button" className="bouton bouton-pilule bouton-secondaire bouton-petit" onClick={() => setVerdict('revele')}>{t('Voir la réponse')}</button>
          </>
        )}
        {(verdict === 'juste' || verdict === 'revele') && (
          <button type="button" className="bouton bouton-pilule bouton-secondaire bouton-petit" onClick={recommencer}><Icone nom="rejouer" taille={14} />{' '}{t('Recommencer')}</button>
        )}
      </div>
      {verdict === 'juste' && <p className="test-verdict" role="status"><Icone nom="juste" taille={16} />{' '}{t('Bonne réponse !')}</p>}
      {verdict === 'faux' && <p className="test-verdict" role="status"><Icone nom="faux" taille={16} />{' '}{t('Pas tout à fait. Relisez la partie au-dessus et réessayez.')}</p>}
      {(verdict === 'juste' || verdict === 'revele') && q.explication && <p className="test-explication" dir="auto">{enLigne(q.explication, 'e')}</p>}
    </section>
  )
}
