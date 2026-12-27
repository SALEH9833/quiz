import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { api } from '../../api.js'
import { useSurveillance } from '../../hooks/useSurveillance.js'
import { useEcranAllume } from '../../hooks/useEcranAllume.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { JeuQuestions } from '../../composants/JeuQuestions.jsx'
import { JeuDirect } from '../../composants/JeuDirect.jsx'
import { MarqueLogo } from '../../composants/Logo.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { Personnage } from '../../composants/Personnage.jsx'
import { PodiumJoueurs } from '../../composants/PodiumJoueurs.jsx'
import { appareilNavigateur, LIBELLES_APPAREILS, listeAppareils } from '../../outils/appareil.js'
import { formaterDuree, pluriel } from '../../outils/format.js'
import { AVERTISSEMENTS, RAISONS, pleinEcranPossible, quitterPleinEcran } from '../../outils/incidents.js'
import { autreGraine, REACTIONS } from '../../outils/personnages.js'
import { Fin } from './Fin.jsx'
import { formaterEcheance } from '../../outils/echeance.js'
import { idUnique } from '../../outils/id.js'
import { t } from '../../outils/langue.js'

// Le navigateur est-il en plein écran ? (se met à jour tout seul)
const ecouterPleinEcran = (rappel) => { document.addEventListener('fullscreenchange', rappel); return () => document.removeEventListener('fullscreenchange', rappel) }
const usePleinEcran = () => useSyncExternalStore(ecouterPleinEcran, () => Boolean(document.fullscreenElement), () => false)
const passerEnPleinEcran = () => { if (pleinEcranPossible() && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}) }

// « Rejoindre une autre session » : la page repart de zéro, sans reprendre automatiquement l'ancienne
function AutreSession({ className = 'bouton bouton-pilule' }) {
  const naviguer = useNavigate()
  return (
    <button type="button" className={className} onClick={() => naviguer('/rejoindre', { state: { nouvelle: idUnique() } })}>
      {t('Rejoindre une autre session')}
    </button>
  )
}
const ATTENTE_MS = 1500

// Rejoindre une session en direct, comme Wayground :
// code (ou lien / QR code) → nom → salle d'attente → le professeur lance → test → fin.
// Pas de compte. Interface à part ; surveillée si le professeur l'a demandé.
// Chaque clic sur « Rejoindre une autre session » (même depuis /rejoindre) repart de zéro
export function SalleSession() {
  const { state } = useLocation()
  return <Salle key={state?.nouvelle ?? 'salle'} />
}

function Salle() {
  const { code: codeUrl } = useParams()
  const { state } = useLocation()
  const [session, setSession] = useState(null)
  const [etape, setEtape] = useState(state?.nouvelle ? 'code' : 'verification')   // verification → code → nom → attente → en-cours → suivi | retire | fermee
  const [partie, setPartie] = useState(null)
  const [raison, setRaison] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [avertissement, setAvertissement] = useState(null)
  const [derniere, setDerniere] = useState(null)       // la dernière session de ce navigateur (terminée) : on peut la revoir
  const [rattrape, setRattrape] = useState(false)      // arrivé en retard, il rattrape : la pause de la classe ne l'arrête pas
  const finie = useRef(false)
  const pouls = usePouls(etape === 'en-cours', (code) => {
    if (finie.current) return
    if (code === 'RETIRE') { finie.current = true; quitterPleinEcran(); setEtape('retire') }
    else if (code === 'FERMEE') { finie.current = true; quitterPleinEcran(); setEtape('suivi') }
    else if (code === 'DELAI') { finie.current = true; quitterPleinEcran(); setEtape('delai') }
  })
  // Devoir : la date limite passe pendant le test, ou il était déjà trop tard
  const surErreurJeu = (err) => {
    if (err.code === 'DELAI_DEPASSE') { finie.current = true; quitterPleinEcran(); setEtape('delai'); return true }
    if (err.code !== 'EXCLU') return false
    exclure()
    return true
  }

  // Exclu ou fini : on ne quitte pas la session, on suit la progression de la salle jusqu'au podium
  function exclure(type) {
    finie.current = true
    setRaison(type ?? null)
    setEtape('suivi')
    quitterPleinEcran()
  }

  // Au chargement : déjà dans une session encore ouverte (page rechargée) ? On y retourne directement.
  // Une session terminée ne se rouvre pas toute seule : on peut en rejoindre une autre.
  useEffect(() => {
    if (etape !== 'verification') return
    api.get('/sessions/participant')
      .then((e) => {
        if ((codeUrl && e.session.code !== codeUrl) || e.statut === 'FERMEE') {
          if (e.partieId) setDerniere(e.session)
          setEtape('code')
          return
        }
        setSession(e.session)
        if (e.partieId && (e.partieTerminee || e.statut === 'FERMEE')) setEtape('suivi')
        else setEtape(e.statut === 'FERMEE' ? 'fermee' : 'attente')
      })
      .catch(() => setEtape('code'))
  }, [etape, codeUrl])

  // Commencer le test : automatique dès que le professeur lance. Le plein écran d'une session surveillée
  // a été demandé en entrant dans la salle (un navigateur n'accepte le plein écran qu'après un clic).
  const pleinEcran = usePleinEcran()
  async function commencer() {
    setErreur(null)
    try {
      setPartie(await api.post('/sessions/participant/commencer'))
      setEtape('en-cours')
    } catch (err) {
      quitterPleinEcran()
      if (err.code === 'EXCLU') exclure()
      else if (err.code === 'RETIRE') setEtape('retire')
      else if (err.code === 'FERMEE') setEtape('fermee')
      else if (err.code === 'DEJA_PASSE') setEtape('suivi')
      else if (err.code === 'DELAI_DEPASSE') setEtape('delai')
      else setErreur(err)
    }
  }

  // Dans la salle et pendant le test : l'écran du téléphone reste allumé (pas de mise en veille en attendant la suite)
  useEcranAllume(etape === 'attente' || etape === 'en-cours')

  // Toutes les sessions sont surveillées : surveillée = exclusion (après 0, 1 ou 2 avertissements) ; libre = le professeur est alerté
  const minuteurAvertissement = useRef(null)
  function afficherAvertissement(a, duree) {
    setAvertissement(a)
    clearTimeout(minuteurAvertissement.current)
    minuteurAvertissement.current = setTimeout(() => setAvertissement(null), duree)
  }
  useSurveillance({
    actif: etape === 'en-cours',
    partieId: partie?.partieId,
    pleinEcranExige: Boolean(session?.surveillee) && pleinEcranPossible(),
    exclure: Boolean(session?.surveillee),
    // Le serveur décide : exclusion, ou avertissement (le professeur a choisi 0, 1 ou 2 avertissements)
    signale: async (type) => {
      if (finie.current) return true
      try {
        const r = await api.post(`/parties/${partie.partieId}/incidents`, { type })
        if (r.exclue) { exclure(type); return true }
        if (r.ignore) return false
        afficherAvertissement({ type, numero: r.avertissement, restants: r.restants }, 9000)
        return false
      } catch {
        return false                  // réseau coupé : rien n'est décidé, la surveillance continue
      }
    },
    alerte: (type) => {
      if (finie.current) return
      api.post(`/parties/${partie.partieId}/incidents`, { type }).catch(() => {})
      afficherAvertissement({ type }, 6000)
    },
  })

  let contenu
  if (etape === 'verification') contenu = <Chargement />
  else if (etape === 'code') {
    contenu = (
      <>
        {derniere && (
          <section className="carte derniere-session">
            <Icone nom="trophee" taille={22} />
            <span>{t('Votre dernière session :')}{' '}<strong>{derniere.titre}</strong></span>
            <button type="button" className="bouton bouton-pilule bouton-secondaire bouton-petit"
              onClick={() => { setSession(derniere); finie.current = true; setEtape('suivi') }}>
              {t('Revoir le classement')}
            </button>
          </section>
        )}
        <SaisieCode codeInitial={codeUrl ?? ''} trouve={(s) => { setSession(s); setEtape('nom') }} />
      </>
    )
  }
  else if (etape === 'nom') contenu = <SaisieNom session={session} entre={() => setEtape('verification')} />
  else if (etape === 'attente') {
    contenu = (
      <SalleAttente session={session} commencer={commencer} erreur={erreur}
        changer={(statut) => setEtape(statut)} />
    )
  } else if (etape === 'en-cours') {
    contenu = (
      <>
      {avertissement && (
        <p className={`avertissement-triche${avertissement.numero ? ' avertissement-grave' : ''}`} role="alert">
          <Icone nom="alerte" taille={18} />
          <span>
            {avertissement.numero ? <strong>{t('Avertissement')}{' '}{avertissement.numero} : </strong> : null}
            {AVERTISSEMENTS[avertissement.type] ?? t('Vous avez quitté le test.')}
            {avertissement.numero
              ? (avertissement.restants > 0
                ? t(' Encore {restants} avertissement avant l’exclusion.', { restants: avertissement.restants })
                : t(' Au prochain écart, vous serez exclu.'))
              : t(' Le professeur a été prévenu.')}
          </span>
        </p>
      )}
      {pouls.pause && !rattrape && (
        <div className="voile-pause" role="status">
          <div className="carte">
            <Icone nom="pause" taille={34} />
            <h2>{t('Pause')}</h2>
            <p>{t('Le professeur a arrêté le chrono. Le test reprend tout seul : restez sur cette page.')}</p>
          </div>
        </div>
      )}
      {session.surveillee && pleinEcranPossible() && !pleinEcran && (
        <div className="voile-plein-ecran" role="dialog" aria-modal="true" aria-labelledby="titre-voile">
          <div className="carte">
            <Icone nom="projeter" taille={30} />
            <h2 id="titre-voile">{t('Passez en plein écran pour voir les questions')}</h2>
            <p>{t('Le chronomètre tourne. Ensuite, quitter le plein écran vous exclut.')}</p>
            <button type="button" className="bouton bouton-pilule bouton-citron bouton-grand" onClick={passerEnPleinEcran}>{t('Passer en plein écran')}</button>
          </div>
        </div>
      )}
      {pouls.annonce && <p className="annonce-temps" role="status"><Icone nom="chrono" taille={18} /> {t('+{s} s ajoutées par le professeur', { s: pouls.annonce })}</p>}
      {pouls.horsLigne && <p className="alerte alerte-info" role="status">{t('Connexion perdue : on se reconnecte… Restez sur cette page.')}</p>}
      {partie.direct ? (
        <JeuDirect key={partie.partieId} partieId={partie.partieId} imageQuiz={partie.quiz?.image} pause={pouls.pause} surRattrapage={setRattrape}
          surFin={() => { finie.current = true; setEtape('suivi'); quitterPleinEcran() }}
          surErreur={surErreurJeu} />
      ) : (
        <JeuQuestions key={partie.partieId} examen={session.examen} sansCorrection={session.sansCorrection} surveille={session.surveillee || (session.examen && !session.sansCorrection)} partieId={partie.partieId} depart={partie} recalage={pouls.recalage} pause={pouls.pause}
          surFin={() => { finie.current = true; setEtape('suivi'); quitterPleinEcran() }}
          surErreur={surErreurJeu} />
      )}
      </>
    )
  } else if (etape === 'suivi') {
    contenu = <SuiviSession session={session} raisonLocale={raison} revenir={() => { finie.current = false; setRaison(null); setEtape('attente') }} />
  } else if (etape === 'delai') {
    contenu = (
      <Fin icone="chrono" titre={t('La date limite du devoir est passée')} retour={null}
        texte={t('Le devoir n’accepte plus de réponses. Celles que vous avez déjà envoyées sont gardées. Besoin de plus de temps ? Demandez au professeur de prolonger pour vous.')}>
        <AutreSession />
      </Fin>
    )
  } else if (etape === 'retire') {
    contenu = <Fin icone="alerte" danger titre={t('Vous avez été retiré de la session')} texte={t('Le professeur vous a retiré de la salle. Demandez-lui le code si c’est une erreur.')} retour={null}><AutreSession /></Fin>
  } else {
    contenu = <Fin icone="alerte" titre={t('Session terminée')} texte={t('Le professeur a terminé cette session.')} retour={null}><AutreSession /></Fin>
  }

  return (
    <div className="salle-examen">
      <header className="salle-entete">
        {/* Pendant le test, pas de sortie par le logo (ce serait un écart) ; sinon, il ramène à l'accueil */}
        {etape === 'en-cours'
          ? <MarqueLogo taille={30} />
          : <Link to="/" className="salle-logo" aria-label={t('Retour à l’accueil')} title={t('Retour à l’accueil')}><MarqueLogo taille={30} /></Link>}
        <strong>{session?.titre ?? t('Rejoindre une session')}</strong>
        {session?.surveillee && <span className="salle-badge"><Icone nom="surveille" taille={16} />{' '}{t('Surveillée')}</span>}
        {session?.devoir && <span className="salle-badge salle-badge-direct"><Icone nom="accueil" taille={16} />{' '}{t('Devoir')}</span>}
        {session && !session.surveillee && !session.devoir && <span className="salle-badge salle-badge-direct"><Icone nom="direct" taille={16} />{' '}{t('En direct')}</span>}
      </header>
      <main className="salle-contenu">{contenu}</main>
    </div>
  )
}

// Pendant le test : « je suis là » toutes les 3 s (le professeur voit qui est connecté).
// En retour : le temps restant (le professeur a pu ajouter +10 s), ou la session fermée / l'élève retiré.
const POULS_MS = 3000
function usePouls(actif, fin) {
  const [etat, setEtat] = useState({ recalage: null, annonce: null, horsLigne: false, pause: false })
  const surFin = useEffectEvent(fin)
  const dernierAjout = useRef(null)
  const echecs = useRef(0)
  useEffect(() => {
    if (!actif) return undefined
    let vivant = true
    let minuteurAnnonce
    const battre = () => api.get('/sessions/participant/pouls')
      .then((r) => {
        if (!vivant) return
        echecs.current = 0
        if (r.statut === 'FERMEE') { surFin('FERMEE'); return }
        if (r.delaiDepasse) { surFin('DELAI'); return }
        // Du temps a été ajouté depuis le dernier pouls : on l'annonce (pas au premier pouls)
        const ajout = dernierAjout.current !== null && r.tempsAjoute > dernierAjout.current ? r.tempsAjoute - dernierAjout.current : null
        dernierAjout.current = r.tempsAjoute
        if (ajout) {
          clearTimeout(minuteurAnnonce)
          minuteurAnnonce = setTimeout(() => { if (vivant) setEtat((e) => ({ ...e, annonce: null })) }, 3500)
        }
        setEtat((e) => ({
          annonce: ajout ?? e.annonce,
          horsLigne: false,
          pause: Boolean(r.pause),
          recalage: r.partie ? { ...r.partie, fin: Date.now() + r.partie.tempsRestant * 1000, cle: Date.now() } : e.recalage,
        }))
      })
      .catch((err) => {
        if (!vivant) return
        if (err.code === 'RETIRE') { surFin('RETIRE'); return }
        echecs.current += 1
        if (echecs.current >= 2) setEtat((e) => ({ ...e, horsLigne: true }))
      })
    battre()
    const minuteur = setInterval(battre, POULS_MS)
    return () => { vivant = false; clearInterval(minuteur); clearTimeout(minuteurAnnonce) }
  }, [actif])
  return etat
}

function SaisieCode({ codeInitial, trouve }) {
  const naviguer = useNavigate()
  const { state } = useLocation()
  const [code, setCode] = useState(codeInitial)
  const [erreur, setErreur] = useState(null)
  const [recherche, setRecherche] = useState(false)

  async function chercher(e) {
    e?.preventDefault()
    setErreur(null)
    setRecherche(true)
    try {
      const s = await api.get(`/sessions/${code}`)
      naviguer(`/rejoindre/${code}`, { replace: true, state })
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
      <h1>{t('Rejoindre une session')}</h1>
      <p>{t('Entrez le code à 6 chiffres affiché par votre professeur. Pas besoin de compte.')}</p>
      <input className="champ-code" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="123456"
        aria-label={t('Code de la session')} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
      <MessageErreur erreur={erreur} />
      <button type="submit" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={code.length !== 6 || recherche}>
        {recherche ? t('Recherche…') : t('Continuer')} <Icone nom="fleche" taille={18} />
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
    if (session.surveillee) passerEnPleinEcran()          // pendant le clic : sinon le navigateur refuse
    setErreur(null)
    setEnvoi(true)
    try {
      await api.post(`/sessions/${session.code}/participants`, { participant: nom, appareil })
      entre()
    } catch (err) {
      // Ce navigateur est déjà dans la session (par exemple exclu) : on y retourne, sans nouveau nom
      if (err.code === 'DEJA_DANS_LA_SESSION') entre()
      else setErreur(err)
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <form className="carte salle-regles" onSubmit={rejoindre}>
      <p className="sur-titre">{t('Session de')}{' '}{session.hote}{' '}{t('· code')}{' '}{session.code}</p>
      <h1>{session.titre}</h1>
      <ul className="liste-icones">
        <li><span className="icone-tuile"><Icone nom="quiz" /></span>{pluriel(session.nombreQuestions, 'question')}</li>
        <li><span className="icone-tuile"><Icone nom="chrono" /></span>{session.direct
          ? t('En direct : toute la classe répond à la même question, en même temps')
          : t('{v1} au maximum, à votre rythme', { v1: formaterDuree(session.dureeTotale) })}</li>
        <li>
          <span className="icone-tuile"><Icone nom={appareil} /></span>
          {session.appareils.length === 3 ? t('Tous les appareils sont acceptés') : t('Uniquement sur {v1}', { v1: listeAppareils(session.appareils) })}
        </li>
      </ul>

      {!permis ? (
        <p className="alerte alerte-erreur">
          {t('Cette session se passe uniquement sur')}{' '}{listeAppareils(session.appareils)}{' '}{t(': vous êtes sur')}{' '}{LIBELLES_APPAREILS[appareil].toLowerCase()}{t('. Rejoignez-la avec le bon appareil.')}
        </p>
      ) : (
        <>
          {session.surveillee && (
            <div className="alerte alerte-erreur salle-avertissement">
              <strong>{t('Session surveillée : pendant le test, vous serez exclu si')}</strong>
              <ul>
                <li>{t('vous changez d’onglet, de fenêtre ou d’application ;')}</li>
                {pleinEcranPossible() && <li>{t('vous quittez le plein écran ;')}</li>}
                <li>{t('vous rechargez ou fermez la page.')}</li>
              </ul>
            </div>
          )}
          {!session.surveillee && (
            <p className="alerte alerte-info">
              <strong>{t('Anti-triche :')}</strong>{' '}{t('si vous changez d’onglet ou d’application, ou essayez de copier, le professeur le voit en direct.')}
            </p>
          )}
          <label className="champ">
            <span>{t('Votre nom (visible par le professeur et les autres participants)')}</span>
            <input required minLength={2} maxLength={30} autoComplete="off" placeholder={t('Prénom et initiale du nom')}
              value={nom} onChange={(e) => setNom(e.target.value)} />
          </label>
          {session.devoir && (session.delaiDepasse ? (
            <p className="alerte alerte-erreur">
              <strong>{t('La date limite de ce devoir est passée')}{session.echeance ? ` (${formaterEcheance(session.echeance)})` : ''}.</strong>
              {' '}{t('Demandez au professeur de prolonger si vous avez besoin de plus de temps.')}
            </p>
          ) : (
            <p className="alerte alerte-info">
              <strong>{t('Devoir à la maison')}{session.echeance ? t(', à faire avant le {v1}', { v1: formaterEcheance(session.echeance) }) : t(', sans date limite')}.</strong>
              {' '}{t('Il commence dès que vous entrez :')}{' '}{pluriel(session.nombreQuestions, 'question')}{t(', environ')}{' '}{formaterDuree(session.dureeTotale)}{t('. Faites-le d’une traite, au calme.')}
            </p>
          ))}
          {session.demandeAcces && (
            <p className="alerte alerte-info">
              <strong>{t('Le test a déjà commencé.')}</strong>{' '}{t('Envoyez votre demande : vous entrerez dès que')}{' '}{session.hote}{' '}{t('l’aura acceptée,')}
              {session.direct ? t(' et vous rattraperez les questions déjà passées avant de rejoindre la classe.') : t(' et vous commencerez votre test.')}
            </p>
          )}
          <MessageErreur erreur={erreur} />
          <button type="submit" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={nom.trim().length < 2 || envoi || (session.devoir && session.delaiDepasse)}>
            {envoi ? t('Connexion…') : session.devoir ? t('Commencer le devoir') : session.demandeAcces ? t('Demander à rejoindre') : t('Entrer dans la salle')} <Icone nom="fleche" taille={18} />
          </button>
        </>
      )}
    </form>
  )
}

// La salle d'attente : on voit qui est là ; dès que le professeur lance, on commence
// Interroge l'état du participant toutes les 1,5 s tant que « actif »
function useEtatParticipant(actif, recu, echec) {
  const surRecu = useEffectEvent(recu)
  const surEchec = useEffectEvent(echec)
  useEffect(() => {
    if (!actif) return undefined
    let vivant = true
    const interroger = () => api.get('/sessions/participant')
      .then((e) => { if (vivant) surRecu(e) })
      .catch((err) => { if (vivant) surEchec(err) })
    interroger()
    const minuteur = setInterval(interroger, ATTENTE_MS)
    return () => { vivant = false; clearInterval(minuteur) }
  }, [actif])
}

// La salle d'attente : son personnage (qu'on peut changer), des réactions, et les autres qui arrivent
function SalleAttente({ session, commencer, erreur, changer }) {
  const [etat, setEtat] = useState(null)
  const [graine, setGraine] = useState(null)        // changement en cours, avant confirmation du serveur
  const [maReaction, setMaReaction] = useState(null)
  const [arrivees, setArrivees] = useState([])      // « Karim a rejoint la salle », quelques secondes
  const connus = useRef(null)
  const demarre = useRef(false)
  const envois = useRef(0)
  const pleinEcran = usePleinEcran()

  useEtatParticipant(true, (e) => {
    setEtat(e)
    // Les nouveaux venus (pas au premier chargement, pas soi-même)
    const noms = e.participants.map((p) => p.nom)
    if (connus.current) {
      const nouveaux = e.participants.filter((p) => !connus.current.has(p.nom) && p.nom !== e.nom)
      if (nouveaux.length) {
        setArrivees((a) => [...a, ...nouveaux.map((p) => ({ ...p, cle: `${p.nom}-${Date.now()}` }))].slice(-4))
        for (const p of nouveaux) setTimeout(() => setArrivees((a) => a.filter((x) => x.nom !== p.nom)), 3500)
      }
    }
    connus.current = new Set(noms)
    if (e.statut === 'FERMEE') changer('fermee')
    // Dès que le professeur lance : le test commence tout seul, pour tout le monde
    if (e.statut === 'LANCEE' && !e.acces && !demarre.current) {
      demarre.current = true
      commencer()
    }
  }, (err) => { if (err.code === 'RETIRE') changer('retire') })

  function changerPersonnage() {
    const g = autreGraine(graine ?? etat?.avatar)
    setGraine(g)
    api.patch('/sessions/participant', { avatar: g }).catch(() => setGraine(null))
  }
  function reagir(cle) {
    envois.current += 1
    setMaReaction({ cle, quand: envois.current })
    api.post('/sessions/participant/reaction', { reaction: cle }).catch(() => {})
  }

  if (!etat) return <Chargement />
  // Entré après le lancement : il attend que le professeur l'accepte
  if (etat.acces === 'EN_ATTENTE' || etat.acces === 'REFUSE') {
    const refuse = etat.acces === 'REFUSE'
    return (
      <section className={`carte salle-attente demande-acces${refuse ? ' demande-refusee' : ''}`}>
        <Personnage graine={monAvatarDe(graine, etat)} taille={110} nom={etat.nom} />
        {refuse ? (
          <>
            <h1>{t('Le professeur n’a pas accepté votre demande')}</h1>
            <p>{t('Demandez-lui directement si c’est une erreur.')}</p>
            <AutreSession />
          </>
        ) : (
          <>
            <h1>{t('Demande envoyée,')}{' '}{etat.nom} !</h1>
            <p className="attente-texte"><span className="points-attente" aria-hidden="true"><i /><i /><i /></span>{' '}{t('Le test a déjà commencé : vous entrerez dès que')}{' '}{session.hote}{' '}{t('acceptera votre demande.')}</p>
            {session.direct && <p className="aide">{t('Vous rattraperez d’abord les questions déjà passées, avec le même chrono que la classe, puis vous suivrez la classe.')}</p>}
            <p className="aide">{t('Gardez cette page ouverte.')}</p>
          </>
        )}
      </section>
    )
  }
  const lancee = etat.statut === 'LANCEE'
  const monAvatar = graine ?? etat.avatar
  // Toute la salle, soi-même en premier
  const salle = [...etat.participants.filter((p) => p.nom === etat.nom), ...etat.participants.filter((p) => p.nom !== etat.nom)]

  return (
    <section className="carte salle-attente">
      {arrivees.length > 0 && (
        <ul className="arrivees" aria-live="polite">
          {arrivees.map((p) => (
            <li key={p.cle}><Personnage graine={p.avatar} taille={28} nom={p.nom} /> <strong>{p.nom}</strong>{' '}{t('a rejoint la salle')}</li>
          ))}
        </ul>
      )}
      {lancee ? (
        <>
          <Personnage graine={monAvatar} taille={110} nom={etat.nom} />
          <h1>{t('C’est parti,')}{' '}{etat.nom} !</h1>
          <Chargement texte={t('Le test commence…')} />
          <MessageErreur erreur={erreur} />
        </>
      ) : (
        <>
          <div className="moi-perso">
            <Personnage graine={monAvatar} taille={120} nom={etat.nom} reaction={maReaction?.cle} cleReaction={maReaction?.quand} />
            <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={changerPersonnage}>
              <Icone nom="de" taille={16} />{' '}{t('Changer de personnage')}
            </button>
          </div>
          <h1>{t('Vous êtes dans la salle,')}{' '}{etat.nom} !</h1>
          {!etat.appareilAutorise && (
            <p className="alerte alerte-erreur" role="alert">
              {t('Le professeur a changé les appareils : cette session se passe maintenant sur')}{' '}{listeAppareils(etat.session.appareils)}.
              {' '}{t('Vous ne pourrez pas commencer sur')}{' '}{LIBELLES_APPAREILS[etat.appareil]?.toLowerCase() ?? t('cet appareil')}{' '}{t(': rejoignez-la avec le bon appareil.')}
            </p>
          )}
          <p className="attente-texte"><span className="points-attente" aria-hidden="true"><i /><i /><i /></span>{' '}{t('Le test commencera tout seul quand')}{' '}{session.hote}{' '}{t('le lancera')}</p>
          {session.surveillee && pleinEcranPossible() && !pleinEcran && (
            <p className="alerte alerte-info rappel-plein-ecran">
              {t('Session surveillée : le test se passe en plein écran.')}
              <button type="button" className="bouton bouton-petit" onClick={passerEnPleinEcran}><Icone nom="projeter" taille={15} />{' '}{t('Passer en plein écran')}</button>
            </p>
          )}
          <div className="reactions" role="group" aria-label={t('Envoyer une réaction à la salle')}>
            {REACTIONS.map((r) => (
              <button key={r.cle} type="button" className="reaction" title={r.libelle} aria-label={r.libelle} onClick={() => reagir(r.cle)}>{r.symbole}</button>
            ))}
          </div>
        </>
      )}
      <div className="attente-noms">
        <strong>{pluriel(etat.participants.length, 'participant')}{' '}{t('dans la salle')}</strong>
        <ul className="grille-persos">
          {salle.map((p) => {
            const moi = p.nom === etat.nom
            return (
              <li key={p.nom} className={moi ? 'moi' : ''}>
                <Personnage graine={moi ? monAvatar : p.avatar} taille={56} nom={p.nom}
                  reaction={moi ? maReaction?.cle : p.reaction} cleReaction={moi ? maReaction?.quand : p.reactionLe} />
                <span>{moi ? t('Vous') : p.nom}</span>
              </li>
            )
          })}
        </ul>
        {salle.length === 1 && <p>{t('Les autres apparaîtront ici dès qu’ils arriveront.')}</p>}
      </div>
    </section>
  )
}

const monAvatarDe = (graine, etat) => graine ?? etat.avatar

// Après le test (fini ou exclu) : son résultat, la progression de toute la salle, puis le podium
function SuiviSession({ session, raisonLocale, revenir }) {
  const [etat, setEtat] = useState(null)
  const [demande, setDemande] = useState({ envoi: false, erreur: null })
  const fermee = etat?.statut === 'FERMEE'
  useEtatParticipant(!fermee, (e) => {
    setEtat(e)
    // Le professeur a accepté le retour : on reprend le test où on en était
    if (e.retour === 'ACCEPTE' && !e.exclu && e.partieId && !e.partieTerminee && e.statut === 'LANCEE') revenir()
  }, () => {})

  async function demanderRetour() {
    setDemande({ envoi: true, erreur: null })
    try {
      await api.post('/sessions/participant/retour')
      setEtat((e) => ({ ...e, retour: 'EN_ATTENTE' }))
      setDemande({ envoi: false, erreur: null })
    } catch (err) {
      setDemande({ envoi: false, erreur: err })
    }
  }

  if (!etat) return <Chargement />
  const n = session.nombreQuestions
  const classes = etat.participants.filter((p) => p.commence && !p.exclu)
  const raison = RAISONS[etat.raison ?? raisonLocale]
  const statut = (p) => {
    if (!p.commence) return t('Pas commencé')
    if (p.exclu) return 'Exclu'
    return p.termine ? t('Terminé') : t('En cours')
  }

  return (
    <div className="suivi-session">
      {etat.exclu ? (
        <section className="carte suivi-moi suivi-exclu">
          <Personnage graine={etat.avatar} taille={72} nom={etat.nom} />
          <div>
            <h1>{t('Vous avez été exclu')}</h1>
            <p>{raison ?? t('Vous avez quitté l’interface.')}{' '}{t('Le professeur a été prévenu. Vous pouvez suivre la fin de la session.')}</p>
            {!fermee && !etat.retour && (
              <>
                <p className="aide">{t('Ce n’était pas volontaire (appel, écran verrouillé…) ? Demandez au professeur de vous laisser revenir. Une seule demande possible.')}</p>
                <button type="button" className="bouton bouton-pilule bouton-citron bouton-petit" disabled={demande.envoi} onClick={demanderRetour}>
                  {t('Demander à revenir au test')}
                </button>
              </>
            )}
            {etat.retour === 'EN_ATTENTE' && <p className="pastille-attente retour-statut">{t('Demande envoyée : le professeur va répondre…')}</p>}
            {etat.retour === 'REFUSE' && <p className="retour-statut retour-refuse">{t('Le professeur a refusé votre retour. Votre score est gardé :')}{' '}{etat.score}{' '}{t('pts.')}</p>}
            <MessageErreur erreur={demande.erreur} />
          </div>
        </section>
      ) : (
        <section className="carte suivi-moi">
          <Personnage graine={etat.avatar} taille={72} nom={etat.nom} />
          <div>
            <h1>{fermee ? t('Session terminée') : t('Terminé !')}</h1>
            <p>{t('Votre score :')}{' '}<strong>{etat.score}{' '}{t('pts')}</strong>.{!fermee && t(' Les autres jouent encore : suivez leur progression.')}</p>
          </div>
          {!session.examen && etat.partieId && (
            <Link to={`/partie/${etat.partieId}/resultat`} className="bouton bouton-pilule bouton-secondaire bouton-petit">{t('Voir la correction')}</Link>
          )}
        </section>
      )}

      {fermee && classes.length > 0 && (
        <section className="carte session-podium">
          <PodiumJoueurs lignes={classes.slice(0, 3).map((p) => ({ pseudo: p.nom, score: p.score, graine: p.avatar }))} unite="pts" />
        </section>
      )}

      <section className="carte">
        <h2 className="titre-carte">{fermee ? t('Classement final') : <><span className="pastille-direct"><i />{' '}{t('En direct')}</span>{' '}{t('Progression de la salle')}</>}</h2>
        <ol className="tableau-direct">
          {etat.participants.map((p) => (
            <li key={p.nom} className={`ligne-direct${p.exclu ? ' statut-exclu' : ''}${p.nom === etat.nom ? ' ligne-moi' : ''}`}>
              <span className="ligne-rang">{p.commence && !p.exclu ? classes.indexOf(p) + 1 : '–'}</span>
              <span className="ligne-nom ligne-avec-perso">
                <Personnage graine={p.avatar} taille={34} nom={p.nom} />
                <span><strong>{p.nom}{p.nom === etat.nom && t(' (vous)')}</strong><small>{statut(p)}</small></span>
              </span>
              <span className="ligne-progression" aria-label={t('{repondues} sur {n} questions', { repondues: p.repondues, n })}>
                <span style={{ width: `${Math.min(100, ((p.repondues ?? 0) / n) * 100)}%` }} />
              </span>
              <span className="ligne-score">{p.score}</span>
            </li>
          ))}
        </ol>
      </section>
      <div className="suivi-actions">
        <Link to="/" className="bouton bouton-pilule bouton-citron"><Icone nom="accueil" taille={18} />{' '}{t('Retour à l’accueil')}</Link>
        <AutreSession className="bouton bouton-pilule bouton-secondaire" />
      </div>
      {!fermee && <p className="aide suivi-aide">{t('Vous pouvez quitter cette page : en revenant sur « Rejoindre », vous retrouverez la progression de la salle.')}</p>}
    </div>
  )
}
