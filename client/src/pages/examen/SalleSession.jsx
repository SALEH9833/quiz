import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useSurveillance } from '../../hooks/useSurveillance.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { JeuQuestions } from '../../composants/JeuQuestions.jsx'
import { MarqueLogo } from '../../composants/Logo.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { appareilNavigateur, LIBELLES_APPAREILS } from '../../outils/appareil.js'
import { formaterDuree, pluriel } from '../../outils/format.js'
import { RAISONS, pleinEcranPossible, quitterPleinEcran } from '../../outils/incidents.js'
import { Fin } from './Fin.jsx'

const RETOUR = { to: '/rejoindre', libelle: 'Rejoindre une autre session' }
const ATTENTE_MS = 2000

// Rejoindre une session en direct, comme Wayground :
// code (ou lien / QR code) → nom → salle d'attente → le professeur lance → test → fin.
// Pas de compte. Interface à part ; surveillée si le professeur l'a demandé.
export function SalleSession() {
  const { code: codeUrl } = useParams()
  const [session, setSession] = useState(null)
  const [etape, setEtape] = useState('verification')   // verification → code → nom → attente → en-cours → termine | exclu | retire | fermee
  const [partie, setPartie] = useState(null)
  const [raison, setRaison] = useState(null)
  const [erreur, setErreur] = useState(null)
  const finie = useRef(false)

  function exclure(type) {
    finie.current = true
    setRaison(type ?? null)
    setEtape('exclu')
    quitterPleinEcran()
  }

  // Au chargement : déjà dans cette session (page rechargée) ? On y retourne directement.
  useEffect(() => {
    if (etape !== 'verification') return
    api.get('/sessions/participant')
      .then((e) => {
        if (codeUrl && e.session.code !== codeUrl) { setEtape('code'); return }
        setSession(e.session)
        setEtape(e.statut === 'FERMEE' ? 'fermee' : e.partieTerminee ? 'termine-deja' : 'attente')
      })
      .catch(() => setEtape('code'))
  }, [etape, codeUrl])

  // Commencer le test (après le lancement). Pour une session surveillée, il faut un clic (plein écran).
  async function commencer() {
    setErreur(null)
    try {
      if (session.surveillee && pleinEcranPossible()) await document.documentElement.requestFullscreen()
      setPartie(await api.post('/sessions/participant/commencer'))
      setEtape('en-cours')
    } catch (err) {
      quitterPleinEcran()
      if (err.code === 'EXCLU') exclure()
      else if (err.code === 'RETIRE') setEtape('retire')
      else if (err.code === 'FERMEE') setEtape('fermee')
      else if (err.code === 'DEJA_PASSE') setEtape('termine-deja')
      else setErreur(err.statut === undefined ? new Error('Le plein écran est obligatoire pour cette session.') : err)
    }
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
  if (etape === 'verification') contenu = <Chargement />
  else if (etape === 'code') contenu = <SaisieCode codeInitial={codeUrl ?? ''} trouve={(s) => { setSession(s); setEtape('nom') }} />
  else if (etape === 'nom') contenu = <SaisieNom session={session} entre={() => setEtape('attente')} />
  else if (etape === 'attente') {
    contenu = (
      <SalleAttente session={session} commencer={commencer} erreur={erreur}
        changer={(statut) => setEtape(statut)} />
    )
  } else if (etape === 'en-cours') {
    contenu = (
      <JeuQuestions key={partie.partieId} examen={session.examen} partieId={partie.partieId} depart={partie}
        surFin={() => { finie.current = true; setEtape('termine'); quitterPleinEcran() }}
        surErreur={(err) => { if (err.code !== 'EXCLU') return false; exclure(); return true }} />
    )
  } else if (etape === 'termine' || etape === 'termine-deja') {
    contenu = (
      <Fin icone="juste" titre="Terminé !" texte="Vos réponses sont arrivées sur l’écran du professeur. Regardez le podium !" retour={RETOUR}>
        {etape === 'termine' && !session.examen && (
          <Link to={`/partie/${partie.partieId}/resultat`} className="bouton bouton-pilule bouton-citron">Voir mon score et la correction</Link>
        )}
      </Fin>
    )
  } else if (etape === 'retire') {
    contenu = <Fin icone="alerte" danger titre="Vous avez été retiré de la session" texte="Le professeur vous a retiré de la salle. Demandez-lui le code si c’est une erreur." retour={RETOUR} />
  } else if (etape === 'fermee') {
    contenu = <Fin icone="alerte" titre="Session terminée" texte="Le professeur a terminé cette session." retour={RETOUR} />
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
        {session && !session.surveillee && <span className="salle-badge salle-badge-direct"><Icone nom="direct" taille={16} /> En direct</span>}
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

function SaisieNom({ session, entre }) {
  const [nom, setNom] = useState('')
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)
  const appareil = appareilNavigateur()
  const permis = session.appareils.includes(appareil)

  async function rejoindre(e) {
    e.preventDefault()
    setErreur(null)
    setEnvoi(true)
    try {
      await api.post(`/sessions/${session.code}/participants`, { participant: nom, appareil })
      entre()
    } catch (err) {
      setErreur(err)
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
          {session.appareils.length === 3 ? 'Tous les appareils sont acceptés' : `Uniquement sur ${LIBELLES_APPAREILS[session.appareils[0]].toLowerCase()}`}
        </li>
      </ul>

      {!permis ? (
        <p className="alerte alerte-erreur">
          Cette session se passe uniquement sur {LIBELLES_APPAREILS[session.appareils[0]].toLowerCase()} :
          vous êtes sur {LIBELLES_APPAREILS[appareil].toLowerCase()}. Rejoignez-la avec le bon appareil.
        </p>
      ) : (
        <>
          {session.surveillee && (
            <div className="alerte alerte-erreur salle-avertissement">
              <strong>Session surveillée : pendant le test, vous serez exclu si</strong>
              <ul>
                <li>vous changez d’onglet, de fenêtre ou d’application ;</li>
                {pleinEcranPossible() && <li>vous quittez le plein écran ;</li>}
                <li>vous rechargez ou fermez la page.</li>
              </ul>
            </div>
          )}
          <label className="champ">
            <span>Votre nom (visible par le professeur et les autres participants)</span>
            <input required minLength={2} maxLength={30} autoComplete="off" placeholder="Prénom et initiale du nom"
              value={nom} onChange={(e) => setNom(e.target.value)} />
          </label>
          <MessageErreur erreur={erreur} />
          <button type="submit" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={nom.trim().length < 2 || envoi}>
            {envoi ? 'Connexion…' : 'Entrer dans la salle'} <Icone nom="fleche" taille={18} />
          </button>
        </>
      )}
    </form>
  )
}

// La salle d'attente : on voit qui est là ; dès que le professeur lance, on commence
function SalleAttente({ session, commencer, erreur, changer }) {
  const [etat, setEtat] = useState(null)
  const demarre = useRef(false)

  const recu = useEffectEvent((e) => {
    setEtat(e)
    if (e.statut === 'FERMEE') changer('fermee')
    // Session libre : on commence tout seul au lancement. Surveillée : il faut un clic (plein écran).
    if (e.statut === 'LANCEE' && !session.surveillee && !demarre.current) {
      demarre.current = true
      commencer()
    }
  })
  const echec = useEffectEvent((err) => { if (err.code === 'RETIRE') changer('retire') })

  useEffect(() => {
    let actif = true
    const interroger = () => api.get('/sessions/participant')
      .then((e) => { if (actif) recu(e) })
      .catch((err) => { if (actif) echec(err) })
    interroger()
    const minuteur = setInterval(interroger, ATTENTE_MS)
    return () => { actif = false; clearInterval(minuteur) }
  }, [])

  const lancee = etat?.statut === 'LANCEE'
  return (
    <section className="carte salle-attente">
      {lancee ? (
        <>
          <span className="icone-tuile icone-tuile-grande"><Icone nom="jouer" taille={30} /></span>
          <h1>C’est parti !</h1>
          {session.surveillee
            ? <button type="button" className="bouton bouton-pilule bouton-citron bouton-grand" onClick={commencer}>Commencer le test <Icone nom="fleche" taille={18} /></button>
            : <Chargement texte="Ouverture du test…" />}
          <MessageErreur erreur={erreur} />
        </>
      ) : (
        <>
          <span className="attente-anneau" aria-hidden="true" />
          <h1>Vous êtes dans la salle{etat ? `, ${etat.nom}` : ''} !</h1>
          <p>En attente du lancement par {session.hote}. Ne fermez pas cette page.</p>
        </>
      )}
      {etat && (
        <div className="attente-noms">
          <strong>{pluriel(etat.participants.length, 'participant')}</strong>
          <ul>{etat.participants.map((n) => <li key={n} className={n === etat.nom ? 'moi' : ''}>{n}</li>)}</ul>
        </div>
      )}
    </section>
  )
}
