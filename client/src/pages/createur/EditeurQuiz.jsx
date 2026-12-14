import { useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { useSession } from '../../session/useSession.js'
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

// BF-C01 à BF-C04 : modifier un quiz, gérer ses questions, le soumettre
export function EditeurQuiz() {
  const { id } = useParams()
  const naviguer = useNavigate()
  const { utilisateur } = useSession()
  const { donnees: quiz, erreur, chargement, recharger } = useApi(`/createur/quiz/${id}`)
  const action = useEnvoi()              // erreurs des boutons (supprimer, monter, soumettre…)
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
        <h1>Quiz introuvable</h1>
        <LienRetour to="/createur">Mes quiz</LienRetour>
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
    if (!window.confirm(`Supprimer définitivement « ${quiz.titre} » ?`)) return
    action.envoyer(() => api.supprimer(`/createur/quiz/${id}`)).then(() => naviguer('/createur', { replace: true })).catch(() => {})
  }

  return (
    <section>
      <LienRetour to="/createur">Mes quiz</LienRetour>
      <EnTetePage titre={quiz.titre} surTitre="Modifier un quiz">
        <BadgeStatut statut={quiz.statut} />
      </EnTetePage>

      <Bandeau quiz={quiz} />
      <MessageErreur erreur={action.erreur} />

      {quiz.statut === 'BROUILLON' && (
        <div className="carte carte-progression">
          <div className="progression-texte">
            <strong>{questions.length} / {MINIMUM_QUESTIONS} questions minimum</strong>
            <span>
              {manque > 0
                ? `Encore ${manque} question${manque > 1 ? 's' : ''} avant de pouvoir soumettre.`
                : 'Prêt à être soumis. Pendant la validation, le quiz ne sera plus modifiable.'}
            </span>
            <span className="progression-barre"><span style={{ width: `${Math.min(100, (questions.length / MINIMUM_QUESTIONS) * 100)}%` }} /></span>
          </div>
          {quiz.mode === 'EXAMEN' ? (
            <div className="actions-gauche">
              <Link to={`/createur/examens/${id}`} className="bouton bouton-pilule">
                <Icone nom="examen" taille={16} /> Élèves et ouverture de l’examen
              </Link>
            </div>
          ) : (
          <div className="actions-gauche">
            <button type="button" className="bouton bouton-pilule" disabled={manque > 0 || action.envoi || edition !== null}
              onClick={() => agir(() => api.post(`/createur/quiz/${id}/soumettre`), { confirmation: 'Soumettre ce quiz à validation ?' })}>
              Soumettre à validation
            </button>
            {utilisateur.role === 'ADMIN' && (
              <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={manque > 0 || action.envoi || edition !== null}
                onClick={() => agir(() => api.patch(`/admin/quiz/${id}`, { decision: 'publier' }), { confirmation: 'Publier directement ce quiz ?' })}>
                Publier directement
              </button>
            )}
          </div>
          )}
        </div>
      )}

      {modifiable && (
        <>
          <h2 className="titre-section">Informations</h2>
          <FormulaireQuiz quiz={quiz} libelle="Enregistrer"
            enregistrer={(champs) => api.patch(`/createur/quiz/${id}`, champs).then(recharger)} />
        </>
      )}

      <div className="titre-actions titre-section">
        <h2>Questions <span className="segments-nombre">{questions.length}</span></h2>
        {edition === null && (
          <span className="titre-boutons">
            {questions.length > 0 && (
              <details className="menu-export">
                <summary className="bouton bouton-secondaire bouton-pilule"><Icone nom="telecharger" taille={16} /> Exporter</summary>
                <div className="menu-export-choix">
                  {[['xlsx', 'Excel (.xlsx)'], ['csv', 'CSV'], ['html', 'HTML (à imprimer)'], ['json', 'JSON']].map(([format, libelle]) => (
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
              <Icone nom="excel" taille={16} /> Importer (Excel, CSV, HTML, JSON)
            </button>
            <button type="button" className="bouton bouton-pilule" onClick={() => setEdition('nouvelle')}>
              <Icone nom="plus" taille={16} /> Ajouter une question
            </button>
            </>)}
          </span>
        )}
      </div>
      {importees > 0 && <p className="alerte alerte-succes" role="status">{importees} question{importees > 1 ? 's' : ''} importée{importees > 1 ? 's' : ''}.</p>}
      {edition === 'import' && (
        <ImportQuestions quizId={id} fermer={() => setEdition(null)}
          importe={(n) => { setImportees(n); setEdition(null); recharger() }} />
      )}

      

      {modifiable && edition === null && questions.length > 1 && (
        <p className="aide-glisser"><Icone nom="poignee" taille={16} /> Glissez une question pour changer sa place (appui long sur téléphone).</p>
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
                  supprimer={() => agir(() => api.supprimer(`/createur/questions/${q.id}`), { confirmation: `Supprimer la question ${i + 1} ?` })} />
              )
            ))}
            {modifiable && edition === null && (
              <li>
                <button type="button" className="carte-ajout" onClick={() => setEdition('nouvelle')}>
                  <span className="icone-tuile"><Icone nom="plus" /></span>
                  Ajouter une question
                </button>
              </li>
            )}
          </ol>
        </SortableContext>
      </DndContext>

      {edition === 'nouvelle' && <div className="carte-pleine-largeur"><EditeurQuestion enregistrer={enregistrerQuestion} annuler={() => setEdition(null)} /></div>}

      {quiz.statut === 'REFUSE' && (
        <p className="alerte alerte-info">Modifiez le quiz pour tenir compte du motif : il redeviendra un brouillon, que vous pourrez soumettre à nouveau.</p>
      )}

      {modifiable && (
        <div className="zone-danger">
          <button type="button" className="bouton bouton-danger" disabled={action.envoi} onClick={supprimerQuiz}>
            <Icone nom="supprimer" taille={16} /> Supprimer ce quiz
          </button>
        </div>
      )}
    </section>
  )
}

function Bandeau({ quiz }) {
  if (quiz.mode === 'EXAMEN' && quiz.statut !== 'BROUILLON') {
    return (
      <p className="alerte alerte-info">
        Examen {quiz.statut === 'PUBLIE' ? 'ouvert' : 'fermé'} : les questions ne sont plus modifiables.{' '}
        <Link to={`/createur/examens/${quiz.id}`}>Élèves et résultats</Link>
      </p>
    )
  }
  if (quiz.statut === 'REFUSE') {
    return <p className="alerte alerte-erreur"><span><strong>Refusé :</strong> {quiz.motifRefus}</span></p>
  }
  if (quiz.statut === 'SOUMIS') {
    return <p className="alerte alerte-info">En attente de validation par un administrateur : le quiz n’est plus modifiable pour l’instant.</p>
  }
  if (quiz.statut === 'PUBLIE') {
    return (
      <p className="alerte alerte-info">
        Publié : il n’est plus modifiable. <Link to={`/createur/quiz/${quiz.id}/statistiques`}>Voir le rapport</Link>
      </p>
    )
  }
  if (quiz.statut === 'ARCHIVE') return <p className="alerte alerte-info">Archivé : il n’apparaît plus dans le catalogue.</p>
  return null
}

// L'ordre choisi par l'utilisateur, tant qu'il porte bien sur les mêmes questions
function trier(questions, ordre) {
  if (!ordre || ordre.length !== questions.length) return questions
  const parId = new Map(questions.map((q) => [q.id, q]))
  return ordre.every((id) => parId.has(id)) ? ordre.map((id) => parId.get(id)) : questions
}

// Une question de la liste. Le haut de la carte sert de poignée : souris, doigt (appui long) ou clavier.
function CarteQuestion({ question: q, numero, total, actions, occupe, monter, descendre, modifier, supprimer, changerTemps }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: q.id, disabled: !actions })
  const style = { transform: CSS.Translate.toString(transform), transition }
  return (
    <li ref={setNodeRef} style={style} className={`carte-element${isDragging ? ' en-deplacement' : ''}`}>
      <div className={`carte-element-haut${actions ? ' poignee-carte' : ''}`} {...(actions ? { ...attributes, ...listeners } : {})}
        aria-label={actions ? `Question ${numero} : ${q.enonce}. Espace pour la déplacer.` : undefined}>
        <span className="icone-tuile numero-question">{numero}</span>
        <div className="carte-element-titre">
          <strong dir="auto">{q.enonce}</strong>
          <small>{TYPES_QUESTION.find((t) => t.valeur === q.type)?.libelle}</small>
        </div>
        {actions && <Icone nom="poignee" taille={18} className="icone-poignee" />}
      </div>
      {q.extraitCode && <pre className="code"><code>{q.extraitCode}</code></pre>}
      <ul className="correction-reponses">
        {q.reponses.map((r, j) => (
          <li key={r.id} className={r.estCorrecte ? 'est-correcte' : ''}>
            <span className="lettre-mini">{q.type === 'ORDRE' || q.type === 'TROUS' ? j + 1 : 'ABCDEF'[j]}</span>{q.type === 'NUMERIQUE' ? formaterNombre(r.texte, q.marge) : q.type === 'TROUS' ? variantes(r.texte) : r.texte}
            {r.estCorrecte && <Icone nom="juste" taille={16} className="icone-juste" />}
          </li>
        ))}
      </ul>
      <TempsQuestion temps={q.temps} modifiable={actions} occupe={occupe} changer={changerTemps} numero={numero} />
      {actions && (
        <div className="carte-actions">
          <button type="button" className="bouton-icone" disabled={numero === 1 || occupe} onClick={monter}
            aria-label={`Monter la question ${numero}`} title="Monter"><Icone nom="triMonte" taille={16} /></button>
          <button type="button" className="bouton-icone" disabled={numero === total || occupe} onClick={descendre}
            aria-label={`Descendre la question ${numero}`} title="Descendre"><Icone nom="triDescend" taille={16} /></button>
          <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={modifier}>
            <Icone nom="modifier" taille={16} /> Modifier
          </button>
          <button type="button" className="bouton bouton-danger bouton-petit pousse-droite"
            aria-label={`Supprimer la question ${numero}`} onClick={supprimer}>
            <Icone nom="supprimer" taille={16} /> Supprimer
          </button>
        </div>
      )}
    </li>
  )
}

// Les secondes pour répondre à une question : modifiables sur la carte (Entrée ou en quittant le champ)
function TempsQuestion({ temps, modifiable, occupe, changer, numero }) {
  const [valeur, setValeur] = useState(String(temps))
  const [connu, setConnu] = useState(temps)
  if (temps !== connu) { setConnu(temps); setValeur(String(temps)) }   // rechargé depuis le serveur

  if (!modifiable) {
    return <p className="temps-question"><Icone nom="chrono" taille={16} /> {temps} s pour répondre</p>
  }
  function valider() {
    const n = Number(valeur)
    if (!Number.isInteger(n) || n < 5 || n > 300) { setValeur(String(temps)); return }
    if (n !== temps) changer(n)
  }
  return (
    <label className="temps-question">
      <Icone nom="chrono" taille={16} />
      <input type="number" min={5} max={300} step={1} value={valeur} disabled={occupe}
        aria-label={`Secondes pour répondre à la question ${numero}`}
        onChange={(e) => setValeur(e.target.value)} onBlur={valider}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} />
      s pour répondre
    </label>
  )
}

// Ce que lit un lecteur d'écran pendant un déplacement au clavier
const CONSIGNES = { draggable: 'Pour déplacer une question : Espace pour la prendre, flèches pour la déplacer, Espace pour la poser, Échap pour annuler.' }
const ANNONCES = {
  onDragStart: () => 'Question prise.',
  onDragOver: ({ over }) => (over ? 'Nouvelle place choisie.' : 'Hors de la liste.'),
  onDragEnd: ({ over }) => (over ? 'Question posée à sa nouvelle place.' : 'Question reposée à sa place.'),
  onDragCancel: () => 'Déplacement annulé.',
}
