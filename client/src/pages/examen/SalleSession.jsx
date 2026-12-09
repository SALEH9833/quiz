import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useSurveillance } from '../../hooks/useSurveillance.js'
import { Icone } from '../../composants/Icone.jsx'
import { JeuQuestions } from '../../composants/JeuQuestions.jsx'
import { MarqueLogo } from '../../composants/Logo.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { appareilNavigateur, LIBELLES_APPAREILS } from '../../outils/appareil.js'
import { formaterDuree, pluriel } from '../../outils/format.js'
import { RAISONS, pleinEcranPossible, quitterPleinEcran } from '../../outils/incidents.js'
import { Fin } from './Fin.jsx'

const RETOUR = { to: '/rejoindre', libelle: 'Rejoindre une autre session' }

// Rejoindre une session en direct : un code (ou un lien / QR code qui le contient), un nom, et c'est parti.
// Pas de compte. Interface à part, comme la salle d'examen ; surveillée si le professeur l'a demandé.
export function SalleSession() {
  const { code: codeUrl } = useParams()
  const [session, setSession] = useState(null)      // les infos de la session trouvée
  const [partie, setPartie] = useState(null)
  const [etape, setEtape] = useState('code')        // code → nom → en-cours → termine | exclu
  const [raison, setRaison] = useState(null)
  const finie = useRef(false)

  function exclure(type) {
    finie.current = true
    setRaison(type ?? null)
    setEtape('exclu')
    quitterPleinEcran()
  }

  useSurveillance({
    actif: etape === 'en-cours' && Boolean(session?.surveillee),
    partieId: partie?.partieId,
    pleinEcranExige: pleinEcranPossible(),
    signale: (type) => {
      if (finie.current) return
      exclure(type)
      api.post(`/parties/${partie.partieId}/incidents`, { type }).catch(() => {})
    },
  })

  let contenu
  if (etape === 'code') {
    contenu = <SaisieCode codeInitial={codeUrl ?? ''} trouve={(s) => { setSession(s); setEtape('nom') }} />
  } else if (etape === 'nom') {
    contenu = <SaisieNom session={session} commence={(p) => { setPartie(p); setEtape('en-cours') }} exclu={() => exclure()} />
  } else if (etape === 'en-cours') {
    contenu = (
      <JeuQuestions key={partie.partieId} examen={session.examen} partieId={partie.partieId} depart={partie}
        surFin={() => { finie.current = true; setEtape('termine'); quitterPleinEcran() }}
        surErreur={(err) => { if (err.code !== 'EXCLU') return false; exclure(); return true }} />
    )
  } else if (etape === 'termine') {
    contenu = (
      <Fin icone="juste" titre="Terminé !" texte="Vos réponses sont arrivées sur l’écran du professeur." retour={RETOUR}>
        {!session.examen && <Link to={`/partie/${partie.partieId}/resultat`} className="bouton bouton-pilule bouton-citron">Voir mon score et la correction</Link>}
      </Fin>
    )
  } else {
    contenu = (
      <Fin icone="alerte" danger titre="Vous avez été exclu de la session" retour={RETOUR}
        texte={`${RAISONS[raison] ?? 'Vous avez quitté l’interface.'} Le professeur a été prévenu.`} />
    )
  }

  return (
    <div className="salle-examen">
      <header className="salle-entete">
        <MarqueLogo taille={30} />
        <strong>{session?.titre ?? 'Rejoindre une session'}</strong>
        {session?.surveillee && <span className="salle-badge"><Icone nom="surveille" taille={16} /> Surveillée</span>}
        {!session?.surveillee && session && <span className="salle-badge salle-badge-direct"><Icone nom="direct" taille={16} /> En direct</span>}
      </header>
      <main className="salle-contenu">{contenu}</main>
    </div>
  )
}

function SaisieCode({ codeInitial, trouve }) {
  const naviguer = useNavigate()
  const [code, setCode] = useState(codeInitial)
  const [erreur, setErreur] = useState(null)
  const [recherche, setRecherche] = useState(false)

  async function chercher(e) {
    e?.preventDefault()
    setErreur(null)
    setRecherche(true)
    try {
      const s = await api.get(`/sessions/${code}`)
      naviguer(`/rejoindre/${code}`, { replace: true })
      trouve(s)
    } catch (err) {
      setErreur(err)
    } finally {
      setRecherche(false)
    }
  }

  return (
    <form className="carte salle-code" onSubmit={chercher}>
      <span className="icone-tuile icone-tuile-grande"><Icone nom="direct" taille={30} /></span>
      <h1>Rejoindre une session</h1>
      <p>Entrez le code à 6 chiffres affiché par votre professeur. Pas besoin de compte.</p>
      <input className="champ-code" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="123456"
        aria-label="Code de la session" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
      <MessageErreur erreur={erreur} />
      <button type="submit" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={code.length !== 6 || recherche}>
        {recherche ? 'Recherche…' : 'Continuer'} <Icone nom="fleche" taille={18} />
      </button>
    </form>
  )
}

function SaisieNom({ session, commence, exclu }) {
  const [nom, setNom] = useState('')
  const [compris, setCompris] = useState(!session.surveillee)
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)
  const appareil = appareilNavigateur()
  const permis = session.appareils.includes(appareil)
  const pleinEcran = session.surveillee && pleinEcranPossible()

  async function rejoindre(e) {
    e.preventDefault()
    setErreur(null)
    setEnvoi(true)
    try {
      if (pleinEcran) await document.documentElement.requestFullscreen()
      commence(await api.post('/parties/session', { code: session.code, participant: nom, appareil }))
    } catch (err) {
      quitterPleinEcran()
      if (err.code === 'EXCLU') exclu()
      else setErreur(err.statut === undefined ? new Error('Le plein écran est obligatoire pour cette session.') : err)
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <form className="carte salle-regles" onSubmit={rejoindre}>
      <p className="sur-titre">Session de {session.hote} · code {session.code}</p>
      <h1>{session.titre}</h1>
      <ul className="liste-icones">
        <li><span className="icone-tuile"><Icone nom="quiz" /></span>{pluriel(session.nombreQuestions, 'question')}</li>
        <li><span className="icone-tuile"><Icone nom="chrono" /></span>{formaterDuree(session.tempsParQuestion)} par question, à votre rythme</li>
        <li>
          <span className="icone-tuile"><Icone nom={appareil} /></span>
          Appareils acceptés : {session.appareils.map((a) => LIBELLES_APPAREILS[a].toLowerCase()).join(', ')}
        </li>
      </ul>

      {!permis ? (
        <p className="alerte alerte-erreur">
          Cette session ne se passe pas sur {LIBELLES_APPAREILS[appareil].toLowerCase()}. Rejoignez-la depuis
          {' '}{session.appareils.map((a) => `un ${LIBELLES_APPAREILS[a].toLowerCase()}`).join(' ou ')}.
        </p>
      ) : (
        <>
          {session.surveillee && (
            <div className="alerte alerte-erreur salle-avertissement">
              <strong>Session surveillée : vous serez exclu si</strong>
              <ul>
                <li>vous changez d’onglet, de fenêtre ou d’application ;</li>
                {pleinEcran && <li>vous quittez le plein écran ;</li>}
                <li>vous rechargez ou fermez la page.</li>
              </ul>
            </div>
          )}
          <label className="champ">
            <span>Votre nom (visible par le professeur)</span>
            <input required minLength={2} maxLength={30} autoComplete="off" placeholder="Prénom et initiale du nom"
              value={nom} onChange={(e) => setNom(e.target.value)} />
          </label>
          {session.surveillee && (
            <label className="case-compris">
              <input type="checkbox" checked={compris} onChange={(e) => setCompris(e.target.checked)} />
              J’ai lu les règles et fermé mes autres onglets.
            </label>
          )}
          <MessageErreur erreur={erreur} />
          <button type="submit" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={!compris || nom.trim().length < 2 || envoi}>
            {envoi ? 'Connexion…' : 'Rejoindre'} <Icone nom="fleche" taille={18} />
          </button>
        </>
      )}
    </form>
  )
}
