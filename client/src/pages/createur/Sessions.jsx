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
import { ORDRE_APPAREILS } from '../../outils/appareil.js'
import { ChoixAppareils } from '../../composants/ChoixAppareils.jsx'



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
                  {s.surveillee && <span><Icone nom="surveille" taille={14} /> {s.avertissements ? `exclusion après ${pluriel(s.avertissements, 'avertissement')}` : 'exclusion immédiate'}</span>}
                  {s.ordreAleatoire === false && <span><Icone nom="direct" taille={14} /> en direct{s.pilote ? ', piloté' : ''}</span>}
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

// L'anti-triche est toujours actif : on choisit ce qui se passe quand un élève quitte le test
const ANTI_TRICHE = [
  { valeur: 'ALERTES', surveillee: false, avertissements: 0, icone: 'surveille', libelle: 'Alertes seulement', aide: 'L’élève continue ; vous voyez chaque écart (onglet, fenêtre, copier).' },
  { valeur: 'UN', surveillee: true, avertissements: 1, icone: 'alerte', libelle: '1 avertissement, puis exclusion', aide: 'Plein écran obligatoire. Au premier écart l’élève est averti, au deuxième il est exclu.' },
  { valeur: 'DEUX', surveillee: true, avertissements: 2, icone: 'alerte', libelle: '2 avertissements, puis exclusion', aide: 'Plein écran obligatoire. Exclu au troisième écart.' },
  { valeur: 'IMMEDIAT', surveillee: true, avertissements: 0, icone: 'alerte', libelle: 'Exclusion immédiate', aide: 'Plein écran obligatoire. Exclu dès le premier écart (comme un examen).' },
]

// L'ordre des questions : mélangé pour chaque élève, ou celui de l'éditeur pour toute la classe
// Déroulé : chacun à son rythme, ou en direct (la même question pour tous), automatique ou piloté
const ORDRES = [
  { valeur: 'RYTHME', icone: 'melange', libelle: 'Chacun à son rythme', aide: 'Ordre mélangé pour chaque élève : deux voisins n’ont pas la même question au même moment.' },
  { valeur: 'AUTO', icone: 'direct', libelle: 'En direct, automatique', aide: 'La même question pour tous. Après chacune : la correction puis le classement, quelques secondes, et la suite arrive seule (vous pouvez avancer plus tôt).' },
  { valeur: 'PILOTE', icone: 'jouer', libelle: 'En direct, vous pilotez', aide: 'La même question pour tous. La correction et le classement restent affichés : c’est vous qui passez à la question suivante.' },
]

function Lancement({ quizInitial }) {
  const naviguer = useNavigate()
  const mesQuiz = useApi('/createur/quiz')
  const action = useEnvoi()
  const [quizId, setQuizId] = useState(quizInitial)
  const [antiTriche, setAntiTriche] = useState('ALERTES')
  const [appareils, setAppareils] = useState(ORDRE_APPAREILS)
  const [deroule, setDeroule] = useState('RYTHME')
  const jouables = mesQuiz.donnees?.filter((q) => q.nombreQuestions > 0) ?? []

  function lancer(e) {
    e.preventDefault()
    const choix = ANTI_TRICHE.find((x) => x.valeur === antiTriche)
    action.envoyer(() => api.post('/createur/sessions', { quizId, appareils, ordreAleatoire: deroule === 'RYTHME', pilote: deroule === 'PILOTE', surveillee: choix.surveillee, avertissements: choix.avertissements }))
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

      <ChoixAppareils appareils={appareils} changer={setAppareils} />

      <fieldset className="choix-mode choix-ordre">
        <legend>Déroulé</legend>
        {ORDRES.map((x) => (
          <label key={x.valeur} className={`choix-mode-option${deroule === x.valeur ? ' actif' : ''}`}>
            <input type="radio" name="ordre-questions" checked={deroule === x.valeur} onChange={() => setDeroule(x.valeur)} />
            <span className="icone-tuile"><Icone nom={x.icone} /></span>
            <span><strong>{x.libelle}</strong><small>{x.aide}</small></span>
          </label>
        ))}
      </fieldset>

      <fieldset className="choix-mode choix-antitriche">
        <legend>Anti-triche</legend>
        {ANTI_TRICHE.map((x) => (
          <label key={x.valeur} className={`choix-mode-option${antiTriche === x.valeur ? ' actif' : ''}`}>
            <input type="radio" name="anti-triche" value={x.valeur} checked={antiTriche === x.valeur} onChange={() => setAntiTriche(x.valeur)} />
            <span className="icone-tuile"><Icone nom={x.icone} /></span>
            <span><strong>{x.libelle}</strong><small>{x.aide}</small></span>
          </label>
        ))}
      </fieldset>

      <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={!quizId || action.envoi}>
        <Icone nom="direct" taille={16} /> Ouvrir la salle d’attente
      </button>
    </form>
  )
}
