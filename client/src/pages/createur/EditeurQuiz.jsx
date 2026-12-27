import { useEffect, useRef, useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { BadgeStatut } from '../../composants/BadgeStatut.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { MINIMUM_QUESTIONS, MODIFIABLES, TYPES_QUESTION } from '../../outils/statuts.js'
import { EditeurQuestion } from './EditeurQuestion.jsx'
import { ImportQuestions } from './ImportQuestions.jsx'
import { exporterQuestions } from '../../outils/importQuestions.js'
import { FormulaireQuiz } from './FormulaireQuiz.jsx'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { formaterNombre } from '../../outils/nombre.js'
import { variantes } from '../../outils/trous.js'
import { dureesAvec } from '../../outils/duree.js'
import { formaterDuree } from '../../outils/format.js'
import { formaterPoints, lirePoints } from '../../outils/note.js'
import { ImageReponse, TexteMath } from '../../composants/TexteMath.jsx'
import { t, pluriel, forme } from '../../outils/langue.js'

// BF-C01 à BF-C04 : modifier un quiz, gérer ses questions, le publier (après la vérification automatique)
export function EditeurQuiz() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const { donnees: quiz, erreur, chargement, recharger } = useApi(`/createur/quiz/${id}`)
  const action = useEnvoi()              // erreurs des boutons (supprimer, monter, publier…)
  const [edition, setEdition] = useState(null)   // null, 'nouvelle', 'import' ou l'id de la question modifiée
  const [importees, setImportees] = useState(0)
  const [ordreLocal, setOrdreLocal] = useState(null)   // le nouvel ordre affiché tout de suite, avant la réponse du serveur
  // Souris : glisser dès 5 px ; doigt : appui long (250 ms) pour ne pas gêner le défilement ; clavier : Espace puis flèches
  const capteurs = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  if (!quiz && chargement) return <Chargement />
  if (erreur?.statut === 404 || erreur?.statut === 400) {
    return (
      <section className="page">
        <h1>{t('Quiz introuvable')}</h1>
        <LienRetour to="/createur">{t('Mes quiz')}</LienRetour>
      </section>
    )
  }
  if (erreur) return <MessageErreur erreur={erreur} reessayer={recharger} />

  const modifiable = MODIFIABLES.includes(quiz.statut)
  const questions = trier(quiz.questions, ordreLocal)
  const manque = Math.max(0, MINIMUM_QUESTIONS - questions.length)

  // Lance une action sur le serveur, puis recharge le quiz
  function agir(appel, { confirmation } = {}) {
    if (confirmation && !window.confirm(confirmation)) return
    action.envoyer(appel).then(recharger).catch(() => {})
  }

  // Boutons monter et descendre, ou glisser-déposer : on affiche le nouvel ordre tout de suite
  function ordonner(ids) {
    setOrdreLocal(ids)
    action.envoyer(() => api.put(`/createur/quiz/${id}/ordre`, { questionIds: ids }))
      .then(recharger)
      .catch(() => setOrdreLocal(null))
  }

  function deplacer(index, decalage) {
    ordonner(arrayMove(questions.map((q) => q.id), index, index + decalage))
  }

  function deposer({ active, over }) {
    if (!over || active.id === over.id) return
    const ids = questions.map((q) => q.id)
    ordonner(arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)))
  }

  async function enregistrerQuestion(corps) {
    if (edition === 'nouvelle') await api.post(`/createur/quiz/${id}/questions`, corps)
    else await api.patch(`/createur/questions/${edition}`, corps)
    setEdition(null)
    recharger()
  }

  function supprimerQuiz() {
    if (!window.confirm(t('Supprimer définitivement « {titre} » ?', { titre: quiz.titre }))) return
    action.envoyer(() => api.supprimer(`/createur/quiz/${id}`)).then(() => naviguer('/createur', { replace: true })).catch(() => {})
  }

  return (
    <section>
      <LienRetour to="/createur">{t('Mes quiz')}</LienRetour>
      <EnTetePage titre={quiz.titre} surTitre={t('Modifier un quiz')}>
        <BadgeStatut statut={quiz.statut} />
      </EnTetePage>

      <Bandeau quiz={quiz} />
      {quiz.statut === 'PUBLIE' && quiz.mode !== 'EXAMEN' && <Visibilite quiz={quiz} agir={agir} envoi={action.envoi} />}
      <MessageErreur erreur={action.erreur} />

      {modifiable && quiz.mode === 'EXAMEN' && (
        <div className="carte carte-progression">
          <div className="progression-texte">
            <strong>{pluriel(questions.length, 'question')}</strong>
            <span>{t('Un examen reste privé : vous l’ouvrez à vos élèves depuis sa page.')}</span>
          </div>
          <div className="actions-gauche">
            <Link to={`/createur/examens/${id}`} className="bouton bouton-pilule">
              <Icone nom="examen" taille={16} />{' '}{t('Élèves et ouverture de l’examen')}
            </Link>
          </div>
        </div>
      )}
      {modifiable && quiz.mode !== 'EXAMEN' && (
        <Publication quiz={quiz} questions={questions}
          manque={manque} occupe={action.envoi || edition !== null}
          publier={() => agir(() => api.post(`/createur/quiz/${id}/publier`), { confirmation: t('Publier ce quiz ? Il sera visible par tout le monde (catalogue, classements, votre page). Ses questions ne seront plus modifiables.') })} />
      )}

      {modifiable && (
        <>
          <h2 className="titre-section">{t('Informations')}</h2>
          <FormulaireQuiz quiz={quiz} libelle={t('Enregistrer')}
            enregistrer={(champs) => api.patch(`/createur/quiz/${id}`, champs).then(recharger)} />
        </>
      )}

      <div className="titre-actions titre-section">
        <h2>{t('Questions')}{' '}<span className="segments-nombre">{questions.length}</span></h2>
        {edition === null && (
          <span className="titre-boutons">
            {questions.length > 0 && (
              <button type="button" className="bouton bouton-secondaire bouton-pilule" disabled={action.envoi}
                title={t('Jouez votre quiz comme un élève pour vérifier que tout fonctionne : rien n’est compté')}
                onClick={() => action.envoyer(() => api.post('/parties/essai', { quizId: id })).then((p) => naviguer(`/partie/${p.partieId}`)).catch(() => {})}>
                <Icone nom="jouer" taille={16} />{' '}{t('Essayer le quiz')}
              </button>
            )}
            {questions.length > 0 && (
              <details className="menu-export">
                <summary className="bouton bouton-secondaire bouton-pilule"><Icone nom="telecharger" taille={16} />{' '}{t('Exporter')}</summary>
                <div className="menu-export-choix">
                  {[['xlsx', t('Excel (.xlsx)')], ['csv', t('CSV')], ['html', t('HTML (à imprimer)')], ['json', t('JSON')]].map(([format, libelle]) => (
                    <button key={format} type="button" className="bouton bouton-secondaire bouton-petit"
                      onClick={(e) => { e.currentTarget.closest('details').open = false; exporterQuestions(quiz.titre, questions, format) }}>
                      {libelle}
                    </button>
                  ))}
                </div>
              </details>
            )}
            {modifiable && (<>
            <button type="button" className="bouton bouton-secondaire bouton-pilule" onClick={() => { setImportees(0); setEdition('import') }}>
              <Icone nom="excel" taille={16} />{' '}{t('Importer (Excel, CSV, JSON, Moodle)')}
            </button>
            <button type="button" className="bouton bouton-pilule" onClick={() => setEdition('nouvelle')}>
              <Icone nom="plus" taille={16} />{' '}{t('Ajouter une question')}
            </button>
            </>)}
          </span>
        )}
      </div>
      {importees > 0 && <p className="alerte alerte-succes" role="status">{pluriel(importees, 'question importée', 'questions importées')}.</p>}
      {edition === 'import' && (
        <ImportQuestions quizId={id} fermer={() => setEdition(null)}
          importe={(n) => { setImportees(n); setEdition(null); recharger() }} />
      )}

      

      {modifiable && edition === null && questions.length > 1 && (
        <ReglageGlobal occupe={action.envoi}
          appliquer={(reglage, message) => agir(() => api.put(`/createur/quiz/${id}/questions/reglage`, reglage), { confirmation: message })} />
      )}
      {questions.length > 0 && <BaremeTotal questions={questions} />}

      {modifiable && edition === null && questions.length > 1 && (
        <p className="aide-glisser"><Icone nom="poignee" taille={16} />{' '}{t('Glissez une question pour changer sa place (appui long sur téléphone).')}</p>
      )}

      <DndContext sensors={capteurs} collisionDetection={closestCenter} onDragEnd={deposer} accessibility={{ announcements: ANNONCES, screenReaderInstructions: CONSIGNES }}>
        <SortableContext items={questions.map((q) => q.id)} strategy={rectSortingStrategy}>
          <ol className="grille-cartes grille-cartes-larges">
            {questions.map((q, i) => (
              edition === q.id ? (
                <li key={q.id} className="carte-pleine-largeur">
                  <EditeurQuestion question={q} enregistrer={enregistrerQuestion} annuler={() => setEdition(null)} />
                </li>
              ) : (
                <CarteQuestion key={q.id} question={q} numero={i + 1} total={questions.length}
                  actions={modifiable && edition === null} occupe={action.envoi}
                  monter={() => deplacer(i, -1)} descendre={() => deplacer(i, 1)}
                  modifier={() => setEdition(q.id)}
                  changerTemps={(temps) => agir(() => api.put(`/createur/questions/${q.id}/temps`, { temps }))}
                  changerBareme={(bareme) => agir(() => api.put(`/createur/questions/${q.id}/bareme`, { bareme }))}
                  supprimer={() => agir(() => api.supprimer(`/createur/questions/${q.id}`), { confirmation: t('Supprimer la question {v1} ?', { v1: i + 1 }) })} />
              )
            ))}
            {modifiable && edition === null && (
              <li>
                <button type="button" className="carte-ajout" onClick={() => setEdition('nouvelle')}>
                  <span className="icone-tuile"><Icone nom="plus" /></span>
                  {t('Ajouter une question')}
                </button>
              </li>
            )}
          </ol>
        </SortableContext>
      </DndContext>

      {edition === 'nouvelle' && <div className="carte-pleine-largeur"><EditeurQuestion enregistrer={enregistrerQuestion} annuler={() => setEdition(null)} /></div>}

      {quiz.statut === 'REFUSE' && (
        <p className="alerte alerte-info">{t('Corrigez le quiz en tenant compte du motif, puis publiez-le à nouveau : la vérification se refait d’elle-même.')}</p>
      )}

      {modifiable && (
        <div className="zone-danger">
          <button type="button" className="bouton bouton-danger" disabled={action.envoi} onClick={supprimerQuiz}>
            <Icone nom="supprimer" taille={16} />{' '}{t('Supprimer ce quiz')}
          </button>
        </div>
      )}
    </section>
  )
}

// Avant la publication : le brouillon est privé (il sert déjà en classe) ; la liste de ce que la vérification
// automatique demande encore, puis le bouton « Publier », qui rend le quiz public tout de suite.
function Publication({ quiz, questions, manque, occupe, publier }) {
  const verification = useApi(`/createur/quiz/${quiz.id}/verification`)
  // Chaque fois que le quiz change (question ajoutée, modifiée, titre…), la vérification se refait
  const { recharger } = verification
  const premier = useRef(true)
  useEffect(() => {
    if (premier.current) { premier.current = false; return }
    recharger()
  }, [quiz, recharger])
  const problemes = verification.donnees?.problemes
  const pret = problemes?.length === 0
  return (
    <div className="carte carte-progression carte-publication">
      <div className="progression-texte">
        <strong>{t('Brouillon privé ·')}{' '}{questions.length} / {MINIMUM_QUESTIONS}{' '}{t('questions minimum')}</strong>
        <span>
          {t('Personne ne le voit encore, mais vous l’utilisez déjà en classe (sessions en direct, devoirs).')}
          {manque > 0 ? t(' Encore {questions} avant de pouvoir le publier.', { questions: pluriel(manque, 'question') }) : t(' Publiez-le quand vous voulez : il deviendra public tout de suite.')}
        </span>
        <span className="progression-barre"><span style={{ width: `${Math.min(100, (questions.length / MINIMUM_QUESTIONS) * 100)}%` }} /></span>
        {problemes?.length > 0 && (
          <details className="verification" open={manque === 0}>
            <summary>{t('À corriger avant de publier (')}{problemes.length})</summary>
            <ul>{problemes.map((p) => <li key={p}>{p}</li>)}</ul>
          </details>
        )}
        {pret && <span className="verification-ok"><Icone nom="juste" taille={15} />{' '}{t('Vérification réussie : le quiz est prêt.')}</span>}
      </div>
      <div className="actions-gauche">
        <button type="button" className="bouton bouton-pilule bouton-citron" disabled={!pret || occupe} onClick={publier}>
          <Icone nom="site" taille={16} />{' '}{t('Publier')}
        </button>
      </div>
    </div>
  )
}

// Public : dans le catalogue, les classements, la page du professeur et les cours.
// Privé : seulement pour vos classes (sessions, devoirs). On passe de l'un à l'autre sans nouvelle vérification.
function Visibilite({ quiz, agir, envoi }) {
  const prive = quiz.mode === 'PRIVE'
  return (
    <div className="carte carte-visibilite">
      <span className="icone-tuile"><Icone nom={prive ? 'cadenas' : 'site'} /></span>
      <div>
        <strong>{prive ? t('Quiz privé') : t('Quiz public')}</strong>
        <p className="aide">{prive
          ? t('Il n’apparaît ni dans le catalogue, ni dans les classements, ni sur votre page. Vous l’utilisez toujours en classe (sessions, devoirs).')
          : t('Tout le monde le voit et y joue. Rendez-le privé pour le garder à vos classes.')}</p>
      </div>
      <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={envoi}
        onClick={() => agir(() => api.put(`/createur/quiz/${quiz.id}/visibilite`, { prive: !prive }),
          { confirmation: prive ? t('Rendre ce quiz public ?') : t('Rendre ce quiz privé ? Il disparaîtra du catalogue et des classements.') })}>
        <Icone nom={prive ? 'site' : 'cadenas'} taille={16} /> {prive ? t('Rendre public') : t('Rendre privé')}
      </button>
    </div>
  )
}

function Bandeau({ quiz }) {
  if (quiz.mode === 'EXAMEN' && quiz.statut !== 'BROUILLON') {
    return (
      <p className="alerte alerte-info">
        {t('Examen')}{' '}{quiz.statut === 'PUBLIE' ? t('ouvert') : t('fermé')}{' '}{t(': les questions ne sont plus modifiables.')}{' '}
        <Link to={`/createur/examens/${quiz.id}`}>{t('Élèves et résultats')}</Link>
      </p>
    )
  }
  if (quiz.statut === 'REFUSE') {
    return <p className="alerte alerte-erreur"><span><strong>{t('Retiré par l’administration :')}</strong> {quiz.motifRefus}</span></p>
  }
  if (quiz.statut === 'PUBLIE') {
    return (
      <p className="alerte alerte-info">
        {t('Publié : ses questions ne sont plus modifiables.')}{' '}<Link to={`/createur/quiz/${quiz.id}/statistiques`}>{t('Voir le rapport')}</Link>
      </p>
    )
  }
  if (quiz.statut === 'ARCHIVE') return <p className="alerte alerte-info">{t('Archivé : il n’apparaît plus dans le catalogue.')}</p>
  return null
}

// L'ordre choisi par l'utilisateur, tant qu'il porte bien sur les mêmes questions
function trier(questions, ordre) {
  if (!ordre || ordre.length !== questions.length) return questions
  const parId = new Map(questions.map((q) => [q.id, q]))
  return ordre.every((id) => parId.has(id)) ? ordre.map((id) => parId.get(id)) : questions
}

// Une question de la liste. Le haut de la carte sert de poignée : souris, doigt (appui long) ou clavier.
function CarteQuestion({ question: q, numero, total, actions, occupe, monter, descendre, modifier, supprimer, changerTemps, changerBareme }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: q.id, disabled: !actions })
  const style = { transform: CSS.Translate.toString(transform), transition }
  return (
    <li ref={setNodeRef} style={style} className={`carte-element${isDragging ? ' en-deplacement' : ''}`}>
      <div className={`carte-element-haut${actions ? ' poignee-carte' : ''}`} {...(actions ? { ...attributes, ...listeners } : {})}
        aria-label={actions ? t('Question {numero} : {enonce}. Espace pour la déplacer.', { numero, enonce: q.enonce }) : undefined}>
        <span className="icone-tuile numero-question">{numero}</span>
        <div className="carte-element-titre">
          <TexteMath as="strong" dir="auto" texte={q.enonce} />
          <small>{TYPES_QUESTION.find((tx) => tx.valeur === q.type)?.libelle}</small>
        </div>
        {actions && <Icone nom="poignee" taille={18} className="icone-poignee" />}
      </div>
      {q.extraitCode && <pre className="code"><code>{q.extraitCode}</code></pre>}
      <ul className="correction-reponses">
        {q.reponses.map((r, j) => (
          <li key={r.id} className={r.estCorrecte ? 'est-correcte' : ''}>
            <span className="lettre-mini">{q.type === 'ORDRE' || q.type === 'TROUS' ? j + 1 : 'ABCDEF'[j]}</span><ImageReponse src={r.image} />{q.type === 'NUMERIQUE' ? formaterNombre(r.texte, q.marge) : q.type === 'TROUS' ? variantes(r.texte) : <TexteMath texte={r.texte} />}
            {r.estCorrecte && <Icone nom="juste" taille={16} className="icone-juste" />}
          </li>
        ))}
      </ul>
      <div className="reglages-question">
        <TempsQuestion temps={q.temps} modifiable={actions} occupe={occupe} changer={changerTemps} numero={numero} />
        {q.type === 'SONDAGE'
          ? <p className="points-question hors-note">{t('Hors note')}</p>
          : <PointsQuestion bareme={q.bareme ?? 1} modifiable={actions} occupe={occupe} changer={changerBareme} numero={numero} />}
      </div>
      {actions && (
        <div className="carte-actions">
          <button type="button" className="bouton-icone" disabled={numero === 1 || occupe} onClick={monter}
            aria-label={t('Monter la question {numero}', { numero })} title={t('Monter')}><Icone nom="triMonte" taille={16} /></button>
          <button type="button" className="bouton-icone" disabled={numero === total || occupe} onClick={descendre}
            aria-label={t('Descendre la question {numero}', { numero })} title={t('Descendre')}><Icone nom="triDescend" taille={16} /></button>
          <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={modifier}>
            <Icone nom="modifier" taille={16} />{' '}{t('Modifier')}
          </button>
          <button type="button" className="bouton bouton-danger bouton-petit pousse-droite"
            aria-label={t('Supprimer la question {numero}', { numero })} onClick={supprimer}>
            <Icone nom="supprimer" taille={16} />{' '}{t('Supprimer')}
          </button>
        </div>
      )}
    </li>
  )
}

// Le temps pour répondre à une question : modifiable sur la carte (en minutes au-delà de 60 s)
function TempsQuestion({ temps, modifiable, occupe, changer, numero }) {
  if (!modifiable) {
    return <p className="temps-question"><Icone nom="chrono" taille={16} /> {formaterDuree(temps)}{' '}{t('pour répondre')}</p>
  }
  return (
    <label className="temps-question">
      <Icone nom="chrono" taille={16} />
      <select value={String(temps)} disabled={occupe} aria-label={t('Temps pour répondre à la question {numero}', { numero })}
        onChange={(e) => { const n = Number(e.target.value); if (n !== temps) changer(n) }}>
        {dureesAvec(temps).map((d) => <option key={d} value={d}>{formaterDuree(d)}</option>)}
      </select>
      {t('pour répondre')}
    </label>
  )
}

// Les points d'une question (barème) : modifiables sur la carte (Entrée ou en quittant le champ)
function PointsQuestion({ bareme, modifiable, occupe, changer, numero }) {
  const [valeur, setValeur] = useState(formaterPoints(bareme))
  const [connu, setConnu] = useState(bareme)
  if (bareme !== connu) { setConnu(bareme); setValeur(formaterPoints(bareme)) }   // rechargé depuis le serveur
  const unite = (n) => `point${n > 1 ? 's' : ''}`

  if (!modifiable) return <p className="points-question"><Icone nom="etoile" taille={16} /> {formaterPoints(bareme)} {unite(bareme)}</p>
  function valider() {
    const n = lirePoints(valeur)
    if (n === null) { setValeur(formaterPoints(bareme)); return }
    if (n !== bareme) changer(n)
  }
  return (
    <label className="points-question">
      <Icone nom="etoile" taille={16} />
      <input type="text" inputMode="decimal" value={valeur} disabled={occupe}
        aria-label={t('Points de la question {numero}', { numero })}
        onChange={(e) => setValeur(e.target.value)} onBlur={valider}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} />
      {unite(bareme)}
    </label>
  )
}

// « Appliquer à toutes les questions » : un barème et un temps uniformes en un clic
function ReglageGlobal({ occupe, appliquer }) {
  const [temps, setTemps] = useState('')
  const [points, setPoints] = useState('')
  const n = points.trim() === '' ? null : lirePoints(points)
  const pointsFaux = points.trim() !== '' && n === null
  const rien = temps === '' && n === null
  function envoyer(e) {
    e.preventDefault()
    if (rien || pointsFaux) return
    const reglage = { ...(temps !== '' ? { temps: Number(temps) } : {}), ...(n !== null ? { bareme: n } : {}) }
    const quoi = [temps !== '' && formaterDuree(Number(temps)), n !== null && `${formaterPoints(n)} point${n > 1 ? 's' : ''}`].filter(Boolean).join(' et ')
    appliquer(reglage, t('Mettre {quoi} à toutes les questions ?', { quoi }))
    setTemps(''); setPoints('')
  }
  return (
    <form className="carte reglage-global" onSubmit={envoyer}>
      <strong>{t('Pour toutes les questions')}</strong>
      <label className="temps-question">
        <Icone nom="chrono" taille={16} />
        <select value={temps} onChange={(e) => setTemps(e.target.value)} aria-label={t('Temps pour toutes les questions')}>
          <option value="">{t('Temps inchangé')}</option>
          {dureesAvec(null).map((d) => <option key={d} value={d}>{formaterDuree(d)}</option>)}
        </select>
      </label>
      <label className="points-question">
        <Icone nom="etoile" taille={16} />
        <input type="text" inputMode="decimal" placeholder="—" value={points} onChange={(e) => setPoints(e.target.value)}
          aria-label={t('Points pour toutes les questions')} aria-invalid={pointsFaux} />
        {t('points')}
      </label>
      <button type="submit" className="bouton bouton-pilule bouton-petit" disabled={occupe || rien || pointsFaux}>{t('Appliquer à toutes les questions')}</button>
      {pointsFaux && <small className="aide aide-erreur">{t('Points : de 0 à 100, par quarts de point (1 ; 1,5 ; 2,25).')}</small>}
    </form>
  )
}

// Le barème du quiz : la somme des points (les sondages ne comptent pas)
function BaremeTotal({ questions }) {
  const notees = questions.filter((q) => q.type !== 'SONDAGE')
  const total = notees.reduce((tx, q) => tx + (q.bareme ?? 1), 0)
  const uniforme = notees.every((q) => (q.bareme ?? 1) === (notees[0]?.bareme ?? 1))
  return (
    <p className="bareme-total">
      <Icone nom="etoile" taille={16} />
      <span>{t('Barème :')}{' '}<strong>{formaterPoints(total)}{' '}{forme(total, 'point')}</strong>{notees.length > 0 && !uniforme ? t(' (les questions ne valent pas toutes autant)') : ''}{t('. La note de l’élève est ramenée sur 20.')}</span>
    </p>
  )
}

// Ce que lit un lecteur d'écran pendant un déplacement au clavier
const CONSIGNES = { draggable: t('Pour déplacer une question : Espace pour la prendre, flèches pour la déplacer, Espace pour la poser, Échap pour annuler.') }
const ANNONCES = {
  onDragStart: () => t('Question prise.'),
  onDragOver: ({ over }) => (over ? t('Nouvelle place choisie.') : t('Hors de la liste.')),
  onDragEnd: ({ over }) => (over ? t('Question posée à sa nouvelle place.') : t('Question reposée à sa place.')),
  onDragCancel: () => t('Déplacement annulé.'),
}
