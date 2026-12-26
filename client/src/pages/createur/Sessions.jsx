import { CHRONO_PAR_DEFAUT, ORDRES, reglagesDeroule } from '../../outils/deroule.js'
import { ChoixChrono } from '../../composants/ChoixChrono.jsx'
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
import { depuisChamp, echeanceParDefaut, formaterEcheance, versChamp } from '../../outils/echeance.js'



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
        resume="Lancez un de vos quiz en classe, ou donnez-le en devoir à la maison : vos élèves le rejoignent avec un code, un lien ou un QR code, sans compte, et vous suivez les scores." />
      <Lancement quizInitial={url.get('quiz') ?? ''} classeInitiale={url.get('classe') ?? ''} />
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
                  <span className={`badge ${s.ouverte ? 'statut-publie' : 'statut-archive'}`}>{!s.ouverte ? 'Terminée' : s.devoir ? (s.echeance && new Date(s.echeance) < new Date() ? 'Date limite passée' : 'Devoir ouvert') : s.lanceeLe ? 'En cours' : 'Salle d’attente'}</span>
                </div>
                <div className="carte-element-meta">
                  <span>{pluriel(s.participants, 'participant')}</span>
                  {s.surveillee && <span><Icone nom="surveille" taille={14} /> {s.avertissements ? `exclusion après ${pluriel(s.avertissements, 'avertissement')}` : 'exclusion immédiate'}</span>}
                  {s.devoir && <span><Icone nom="accueil" taille={14} /> devoir{s.classe ? ` de la classe ${s.classe}` : ''} {s.echeance ? `jusqu’au ${formaterEcheance(s.echeance)}` : 'sans date limite'}</span>}
                  {s.ordreAleatoire === false && <span><Icone nom="direct" taille={14} /> en direct{s.pilote ? ', piloté' : ''}</span>}
                  {s.sansCorrection && <span><Icone nom="masque" taille={14} /> sans correction</span>}
                  <span className="appareils-mini">{s.appareils.map((a) => <Icone key={a} nom={a} taille={15} />)}</span>
                </div>
                <div className="carte-actions">
                  <Link to={`/createur/sessions/${s.id}`} className="bouton bouton-petit">
                    {!s.ouverte ? 'Voir les résultats' : s.devoir ? 'Suivre le devoir' : 'Suivre en direct'} <Icone nom="fleche" taille={16} />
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

// En classe (salle d'attente, puis vous lancez) ou à la maison (devoir : chacun quand il veut, avant la date limite)
const LIEUX = [
  { valeur: 'CLASSE', icone: 'direct', libelle: 'En classe', aide: 'Les élèves entrent dans la salle d’attente, vous lancez quand tout le monde est là.' },
  { valeur: 'MAISON', icone: 'accueil', libelle: 'Devoir à la maison', aide: 'Chaque élève entre avec le code quand il est libre et le fait à son rythme, avant la date limite.' },
]

// L'ordre des questions : mélangé pour chaque élève, ou celui de l'éditeur pour toute la classe

function Lancement({ quizInitial, classeInitiale }) {
  const naviguer = useNavigate()
  const mesQuiz = useApi('/createur/quiz')
  const action = useEnvoi()
  const [quizId, setQuizId] = useState(quizInitial)
  const [antiTriche, setAntiTriche] = useState('ALERTES')
  const [appareils, setAppareils] = useState(ORDRE_APPAREILS)
  const [deroule, setDeroule] = useState('RYTHME')
  const [chrono, setChrono] = useState(CHRONO_PAR_DEFAUT)
  const [lieu, setLieu] = useState(classeInitiale ? 'MAISON' : 'CLASSE')   // CLASSE (en direct ou à son rythme) ou MAISON (devoir)
  const [pourClasse, setPourClasse] = useState(classeInitiale)           // devoir : '' (avec le code, sans compte) ou une classe
  const mesClasses = useApi('/createur/classes')
  const [limite, setLimite] = useState(echeanceParDefaut)    // devoir : la date limite (champ date et heure)
  const [sansLimite, setSansLimite] = useState(false)
  const devoir = lieu === 'MAISON'
  const jouables = mesQuiz.donnees?.filter((q) => q.nombreQuestions > 0) ?? []

  function lancer(e) {
    e.preventDefault()
    const choix = ANTI_TRICHE.find((x) => x.valeur === antiTriche)
    const commun = { quizId, appareils, surveillee: choix.surveillee, avertissements: choix.avertissements }
    const corps = devoir
      ? { ...commun, devoir: true, echeance: sansLimite ? null : depuisChamp(limite), ...(pourClasse ? { classeId: pourClasse } : {}) }
      : { ...commun, ...reglagesDeroule(deroule), ...(deroule === 'PILOTE' ? { chrono } : {}) }
    action.envoyer(() => api.post('/createur/sessions', corps))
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
        {quizId && (
          <button type="button" className="bouton-lien lien-essai" disabled={action.envoi}
            onClick={() => action.envoyer(() => api.post('/parties/essai', { quizId })).then((p) => naviguer(`/partie/${p.partieId}`)).catch(() => {})}>
            <Icone nom="jouer" taille={14} /> Essayer ce quiz d’abord, comme un élève (rien n’est compté)
          </button>
        )}
      </div>

      <fieldset className="choix-mode choix-lieu">
        <legend>Où ?</legend>
        {LIEUX.map((x) => (
          <label key={x.valeur} className={`choix-mode-option${lieu === x.valeur ? ' actif' : ''}`}>
            <input type="radio" name="lieu" checked={lieu === x.valeur} onChange={() => setLieu(x.valeur)} />
            <span className="icone-tuile"><Icone nom={x.icone} /></span>
            <span><strong>{x.libelle}</strong><small>{x.aide}</small></span>
          </label>
        ))}
      </fieldset>

      {devoir && (
        <div className="champ">
          <label htmlFor="pour-qui">Pour qui ?</label>
          <select id="pour-qui" value={pourClasse} onChange={(e) => setPourClasse(e.target.value)}>
            <option value="">Tous ceux qui ont le code (sans compte)</option>
            {mesClasses.donnees?.map((c) => <option key={c.id} value={c.id}>La classe {c.nom} ({pluriel(c.nombreEleves, 'élève')})</option>)}
          </select>
          <small className="aide">{pourClasse
            ? 'Seuls les élèves de la classe, connectés à leur compte, le font depuis « Mes devoirs » ; leurs notes vont dans le tableau de la classe.'
            : 'Chacun entre avec le code et son prénom, sans compte.'}</small>
        </div>
      )}

      {devoir && (
        <fieldset className="choix-echeance">
          <legend>Date limite</legend>
          <label className="champ">
            <span>À rendre avant le</span>
            <input type="datetime-local" required={!sansLimite} disabled={sansLimite} min={versChamp(new Date())}
              value={limite} onChange={(e) => setLimite(e.target.value)} />
          </label>
          <label className="case">
            <input type="checkbox" checked={sansLimite} onChange={(e) => setSansLimite(e.target.checked)} />
            Sans date limite : le devoir reste ouvert jusqu’à ce que je le ferme
          </label>
          <small className="aide">Vous pourrez prolonger plus tard, pour toute la classe ou pour un seul élève.</small>
        </fieldset>
      )}

      <ChoixAppareils appareils={appareils} changer={setAppareils} />

      {!devoir && <fieldset className="choix-mode choix-ordre">
        <legend>Déroulé</legend>
        {ORDRES.map((x) => (
          <label key={x.valeur} className={`choix-mode-option${deroule === x.valeur ? ' actif' : ''}`}>
            <input type="radio" name="ordre-questions" checked={deroule === x.valeur} onChange={() => setDeroule(x.valeur)} />
            <span className="icone-tuile"><Icone nom={x.icone} /></span>
            <span><strong>{x.libelle}</strong><small>{x.aide}</small></span>
          </label>
        ))}
        {deroule === 'PILOTE' && <ChoixChrono valeur={chrono} changer={setChrono} />}
      </fieldset>}

      <fieldset className="choix-mode choix-antitriche">
        <legend>Anti-triche</legend>
        {ANTI_TRICHE.map((x) => (
          <label key={x.valeur} className={`choix-mode-option${antiTriche === x.valeur ? ' actif' : ''}`}>
            <input type="radio" name="anti-triche" value={x.valeur} checked={antiTriche === x.valeur} onChange={() => setAntiTriche(x.valeur)} />
            <span className="icone-tuile"><Icone nom={x.icone} /></span>
            <span><strong>{x.libelle}</strong><small>{x.aide}</small></span>
          </label>
        ))}
        <p className="aide"><Link to="/surveillance-des-examens" target="_blank" rel="noopener">Ce que la surveillance voit, et ses limites</Link></p>
      </fieldset>

      <button type="submit" className="bouton bouton-pilule bouton-citron" disabled={!quizId || action.envoi || (devoir && !sansLimite && !depuisChamp(limite))}>
        {devoir
          ? <><Icone nom="accueil" taille={16} /> Donner le devoir</>
          : <><Icone nom="direct" taille={16} /> Ouvrir la salle d’attente</>}
      </button>
    </form>
  )
}
