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
import { LIBELLES_APPAREILS } from '../../outils/appareil.js'
import { formaterDateCourte, pluriel } from '../../outils/format.js'

const APPAREILS = ['ORDINATEUR', 'TABLETTE', 'TELEPHONE']

// Les sessions en direct (comme Wayground) : lancer un de mes quiz, les élèves rejoignent sans compte
export function Sessions() {
  const [url] = useSearchParams()
  const sessions = useApi('/createur/sessions')
  return (
    <>
      <EnTetePage titre="Sessions en direct"
        resume="Lancez un de vos quiz : vos élèves le rejoignent avec un code, un lien ou un QR code, sans compte, et vous suivez les scores en direct." />
      <Lancement quizInitial={url.get('quiz') ?? ''} />
      <section className="carte">
        <h2 className="titre-carte">Sessions récentes</h2>
        {sessions.chargement && !sessions.donnees && <Chargement />}
        <MessageErreur erreur={sessions.erreur} reessayer={sessions.recharger} />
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
                  <span className={`badge ${s.ouverte ? 'statut-publie' : 'statut-archive'}`}>{s.ouverte ? 'Ouverte' : 'Fermée'}</span>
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
  const [appareils, setAppareils] = useState(APPAREILS)
  const jouables = mesQuiz.donnees?.filter((q) => q.nombreQuestions > 0) ?? []

  const basculer = (a) => setAppareils((liste) => (liste.includes(a) ? liste.filter((x) => x !== a) : [...liste, a]))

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
        <legend>Appareils autorisés</legend>
        {APPAREILS.map((a) => (
          <label key={a} className={`choix-appareil${appareils.includes(a) ? ' actif' : ''}`}>
            <input type="checkbox" checked={appareils.includes(a)} onChange={() => basculer(a)} />
            <Icone nom={a} taille={26} />
            <span>{LIBELLES_APPAREILS[a]}</span>
          </label>
        ))}
      </fieldset>

      <label className="case-compris">
        <input type="checkbox" checked={surveillee} onChange={(e) => setSurveillee(e.target.checked)} />
        <span>
          Surveillance : plein écran obligatoire ; un élève qui change d’onglet, de fenêtre ou recharge la page est exclu, et vous le voyez.
        </span>
      </label>

      <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={!quizId || appareils.length === 0 || action.envoi}>
        <Icone nom="direct" taille={16} /> Lancer la session
      </button>
    </form>
  )
}
