import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'

// Soit tous les appareils, soit un seul type
const CHOIX_APPAREILS = [
  { valeur: 'TOUS', libelle: 'Tous les appareils', icone: 'participants', appareils: ['ORDINATEUR', 'TABLETTE', 'TELEPHONE'] },
  { valeur: 'ORDINATEUR', libelle: 'Ordinateur seulement', icone: 'ORDINATEUR', appareils: ['ORDINATEUR'] },
  { valeur: 'TABLETTE', libelle: 'Tablette seulement', icone: 'TABLETTE', appareils: ['TABLETTE'] },
  { valeur: 'TELEPHONE', libelle: 'Téléphone seulement', icone: 'TELEPHONE', appareils: ['TELEPHONE'] },
]

// Les sessions en direct (comme Wayground) : lancer un de mes quiz, les élèves rejoignent sans compte
export function Sessions() {
  const [url] = useSearchParams()
  const sessions = useApi('/createur/sessions')
  const action = useEnvoi()
  const terminees = sessions.donnees?.filter((s) => !s.ouverte).length ?? 0

  function effacer(s) {
    if (!window.confirm(`Effacer la session « ${s.titre} » (code ${s.code}) ? Ses résultats seront perdus.`)) return
    action.envoyer(() => api.supprimer(`/createur/sessions/${s.id}`)).then(sessions.recharger).catch(() => {})
  }
  function viderHistorique() {
    if (!window.confirm(`Effacer ${pluriel(terminees, 'session terminée', 'sessions terminées')} de l’historique ? Leurs résultats seront perdus. Les sessions ouvertes restent.`)) return
    action.envoyer(() => api.supprimer('/createur/sessions')).then(sessions.recharger).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre="Sessions en direct"
        resume="Lancez un de vos quiz : vos élèves le rejoignent avec un code, un lien ou un QR code, sans compte, et vous suivez les scores en direct." />
      <Lancement quizInitial={url.get('quiz') ?? ''} />
      <section className="carte">
        <div className="titre-actions">
          <h2 className="titre-carte">Historique des sessions</h2>
          {terminees > 0 && (
            <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={viderHistorique}>
              <Icone nom="supprimer" taille={15} /> Effacer les sessions terminées
            </button>
          )}
        </div>
        {sessions.chargement && !sessions.donnees && <Chargement />}
        <MessageErreur erreur={sessions.erreur ?? action.erreur} reessayer={sessions.erreur ? sessions.recharger : undefined} />
        {sessions.donnees?.length === 0 && <EtatVide icone="direct" titre="Aucune session pour l’instant" texte="Lancez votre première session ci-dessus." />}
        {sessions.donnees?.length > 0 && (
          <ul className="grille-cartes grille-cartes-larges">
            {sessions.donnees.map((s) => (
              <li key={s.id} className="carte-element">
                <div className="carte-element-haut">
                  <span className="icone-tuile"><Icone nom="direct" /></span>
                  <div className="carte-element-titre">
                    <strong>{s.titre}</strong>
                    <small>code {s.code} · {formaterDateCourte(s.creeLe)}</small>
                  </div>
                  <span className={`badge ${s.ouverte ? 'statut-publie' : 'statut-archive'}`}>{!s.ouverte ? 'Terminée' : s.lanceeLe ? 'En cours' : 'Salle d’attente'}</span>
                </div>
                <div className="carte-element-meta">
                  <span>{pluriel(s.participants, 'participant')}</span>
                  {s.surveillee && <span><Icone nom="surveille" taille={14} /> surveillée</span>}
                  <span className="appareils-mini">{s.appareils.map((a) => <Icone key={a} nom={a} taille={15} />)}</span>
                </div>
                <div className="carte-actions">
                  <Link to={`/createur/sessions/${s.id}`} className="bouton bouton-petit">
                    {s.ouverte ? 'Suivre en direct' : 'Voir les résultats'} <Icone nom="fleche" taille={16} />
                  </Link>
                  {!s.ouverte && (
                    <button type="button" className="bouton bouton-danger bouton-petit pousse-droite" disabled={action.envoi} onClick={() => effacer(s)}>
                      <Icone nom="supprimer" taille={15} /> Effacer
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function Lancement({ quizInitial }) {
  const naviguer = useNavigate()
  const mesQuiz = useApi('/createur/quiz')
  const action = useEnvoi()
  const [quizId, setQuizId] = useState(quizInitial)
  const [surveillee, setSurveillee] = useState(false)
  const [choix, setChoix] = useState('TOUS')
  const appareils = CHOIX_APPAREILS.find((c) => c.valeur === choix).appareils
  const jouables = mesQuiz.donnees?.filter((q) => q.nombreQuestions > 0) ?? []

  function lancer(e) {
    e.preventDefault()
    action.envoyer(() => api.post('/createur/sessions', { quizId, surveillee, appareils }))
      .then((s) => naviguer(`/createur/sessions/${s.id}`)).catch(() => {})
  }

  return (
    <form className="carte formulaire lancement" onSubmit={lancer}>
      <h2 className="titre-carte">Lancer une session</h2>
      <MessageErreur erreur={action.erreur ?? mesQuiz.erreur} />
      <div className="champ">
        <label htmlFor="quiz-session">Quiz</label>
        <select id="quiz-session" required value={quizId} onChange={(e) => setQuizId(e.target.value)}>
          <option value="" disabled>Choisir un de mes quiz…</option>
          {jouables.map((q) => (
            <option key={q.id} value={q.id}>{q.titre} ({pluriel(q.nombreQuestions, 'question')}{q.mode === 'EXAMEN' ? ', examen' : ''})</option>
          ))}
        </select>
      </div>

      <fieldset className="choix-appareils">
        <legend>Sur quel appareil se passe le test ?</legend>
        {CHOIX_APPAREILS.map((c) => (
          <label key={c.valeur} className={`choix-appareil${choix === c.valeur ? ' actif' : ''}`}>
            <input type="radio" name="appareils" value={c.valeur} checked={choix === c.valeur} onChange={() => setChoix(c.valeur)} />
            <Icone nom={c.icone} taille={26} />
            <span>{c.libelle}</span>
          </label>
        ))}
      </fieldset>

      <label className="case-compris">
        <input type="checkbox" checked={surveillee} onChange={(e) => setSurveillee(e.target.checked)} />
        <span>
          Surveillance : plein écran obligatoire ; un élève qui change d’onglet, de fenêtre ou recharge la page est exclu, et vous le voyez.
        </span>
      </label>

      <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={!quizId || action.envoi}>
        <Icone nom="direct" taille={16} /> Ouvrir la salle d’attente
      </button>
    </form>
  )
}
