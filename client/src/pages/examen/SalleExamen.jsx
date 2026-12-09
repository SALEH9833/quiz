import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useSurveillance } from '../../hooks/useSurveillance.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { JeuQuestions } from '../../composants/JeuQuestions.jsx'
import { MarqueLogo } from '../../composants/Logo.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDuree, pluriel } from '../../outils/format.js'

const RAISONS = {
  ONGLET_CACHE: 'Vous avez changé d’onglet ou réduit la fenêtre.',
  FENETRE_QUITTEE: 'Vous êtes passé dans une autre fenêtre ou une autre application.',
  PLEIN_ECRAN_QUITTE: 'Vous êtes sorti du plein écran.',
  AUTRE_ONGLET: 'Un autre onglet du site a été ouvert pendant l’examen.',
  PAGE_QUITTEE: 'Vous avez rechargé ou quitté la page de l’examen.',
}

const pleinEcranPossible = () => Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen)
const quitterPleinEcran = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }

// La salle d'examen : une interface à part (ni en-tête ni barre latérale), en plein écran, surveillée.
// Étapes : accueil (les règles) → en cours → terminé, ou exclu au premier écart.
export function SalleExamen() {
  const { id } = useParams()
  const info = useApi(`/examens/${id}`)

  return (
    <div className="salle-examen">
      <header className="salle-entete">
        <MarqueLogo taille={30} />
        <strong>{info.donnees?.titre ?? 'Examen'}</strong>
        <span className="salle-badge"><Icone nom="surveille" taille={16} /> Examen surveillé</span>
      </header>
      <main className="salle-contenu">
        {info.chargement && <Chargement />}
        {info.erreur?.statut === 404 && <Fin icone="alerte" titre="Examen introuvable" texte="Vous n’êtes pas inscrit à cet examen." />}
        {info.erreur && info.erreur.statut !== 404 && <MessageErreur erreur={info.erreur} reessayer={info.recharger} />}
        {info.donnees && <Deroule examen={info.donnees} />}
      </main>
    </div>
  )
}

function Deroule({ examen }) {
  // Au chargement, l'état vient du serveur ; ensuite, de ce qui se passe dans la salle
  const [etape, setEtape] = useState(() => ({ A_PASSER: 'accueil', EN_COURS: 'reprise' }[examen.statut] ?? examen.statut))
  const [partie, setPartie] = useState(null)      // { partieId, question, tempsRestant, quiz }
  const [raison, setRaison] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [demarrage, setDemarrage] = useState(false)
  const pleinEcranExige = pleinEcranPossible()
  // Passe à true AVANT de quitter le plein écran à la fin : cette sortie-là n'est pas un écart
  const finie = useRef(false)

  function terminer() {
    finie.current = true
    setEtape('termine')
    quitterPleinEcran()
  }

  function exclure(type) {
    finie.current = true
    setRaison(type ?? null)
    setEtape('exclu')
    quitterPleinEcran()
  }

  // Écart détecté par le navigateur : l'élève est exclu tout de suite, le serveur est prévenu
  useSurveillance({
    actif: etape === 'en-cours',
    partieId: partie?.partieId,
    pleinEcranExige,
    signale: (type) => {
      if (finie.current) return
      exclure(type)
      api.post(`/parties/${partie.partieId}/incidents`, { type }).catch(() => {})
    },
  })

  // Une partie était déjà en cours : la page a été rechargée (ou ouverte ailleurs). Le serveur tranche.
  useEffect(() => {
    if (etape !== 'reprise') return
    api.post('/parties/examen', { quizId: examen.id })
      .catch((err) => (err.code === 'EXCLU' ? exclure('PAGE_QUITTEE') : setErreur(err)))
  }, [etape, examen.id])

  async function commencer() {
    setErreur(null)
    setDemarrage(true)
    try {
      if (pleinEcranExige) await document.documentElement.requestFullscreen()
      const depart = await api.post('/parties/examen', { quizId: examen.id })
      setPartie(depart)
      setEtape('en-cours')
    } catch (err) {
      quitterPleinEcran()
      if (err.code === 'EXCLU') exclure()
      else setErreur(err.statut === undefined ? new Error('Le plein écran est obligatoire pour cet examen.') : err)
    } finally {
      setDemarrage(false)
    }
  }

  if (etape === 'accueil') {
    return (
      <Accueil examen={examen} commencer={commencer} demarrage={demarrage} erreur={erreur} pleinEcran={pleinEcranExige} />
    )
  }
  if (etape === 'en-cours') {
    return (
      <JeuQuestions key={partie.partieId} examen partieId={partie.partieId} depart={partie}
        surFin={terminer}
        surErreur={(err) => { if (err.code !== 'EXCLU') return false; exclure(); return true }} />
    )
  }
  if (etape === 'termine') return <Termine partieId={partie?.partieId ?? examen.partieId} />
  if (etape === 'exclu' || etape === 'EXCLU') {
    return (
      <Fin icone="alerte" danger titre="Vous avez été exclu de l’examen"
        texte={`${RAISONS[raison] ?? 'Vous avez quitté l’interface de l’examen.'} Votre professeur a été prévenu : lui seul peut vous autoriser à recommencer.`} />
    )
  }
  if (etape === 'TERMINE') return <Termine partieId={examen.partieId} />
  if (etape === 'FERME') return <Fin icone="alerte" titre="Examen fermé" texte="Votre professeur a fermé cet examen." />
  if (etape === 'reprise') return erreur ? <MessageErreur erreur={erreur} /> : <Chargement />
  return null
}

function Accueil({ examen, commencer, demarrage, erreur, pleinEcran }) {
  const [compris, setCompris] = useState(false)
  return (
    <section className="salle-accueil">
      <div className="carte salle-regles">
        <p className="sur-titre">{examen.categorie} · proposé par {examen.professeur}</p>
        <h1>{examen.titre}</h1>
        <ul className="liste-icones">
          <li><span className="icone-tuile"><Icone nom="quiz" /></span>{pluriel(examen.nombreQuestions, 'question')}</li>
          <li><span className="icone-tuile"><Icone nom="chrono" /></span>{formaterDuree(examen.tempsParQuestion)} par question</li>
          <li><span className="icone-tuile"><Icone nom="surveille" /></span>Pas de correction pendant l’examen : votre professeur reçoit vos résultats</li>
        </ul>

        <div className="alerte alerte-erreur salle-avertissement">
          <strong>Vous serez exclu immédiatement si :</strong>
          <ul>
            <li>vous changez d’onglet ou de fenêtre, ou vous ouvrez une autre application ;</li>
            {pleinEcran && <li>vous quittez le plein écran (touche Échap) ;</li>}
            <li>vous rechargez ou fermez la page ;</li>
            <li>vous ouvrez l’examen dans un autre navigateur ou sur un autre appareil.</li>
          </ul>
          <span>Chaque écart est signalé à votre professeur.</span>
        </div>

        <label className="case-compris">
          <input type="checkbox" checked={compris} onChange={(e) => setCompris(e.target.checked)} />
          J’ai lu les règles. Je ferme mes autres onglets et applications avant de commencer.
        </label>
        <MessageErreur erreur={erreur} />
        <div className="actions-gauche">
          <button type="button" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={!compris || demarrage} onClick={commencer}>
            {demarrage ? 'Ouverture…' : 'Commencer l’examen'} <Icone nom="fleche" taille={18} />
          </button>
          <Link to="/profil/examens" className="bouton bouton-pilule bouton-secondaire">Plus tard</Link>
        </div>
      </div>
    </section>
  )
}

function Termine({ partieId }) {
  const resultat = useApi(partieId ? `/parties/${partieId}/resultat` : null)
  const r = resultat.donnees
  return (
    <Fin icone="juste" titre="Examen terminé" texte="Vos réponses ont été envoyées à votre professeur.">
      {r && (
        <div className="salle-score">
          <strong>{r.score}<small> points</small></strong>
          <span>{r.bonnesReponses} bonne{r.bonnesReponses > 1 ? 's' : ''} réponse{r.bonnesReponses > 1 ? 's' : ''} sur {r.nombreQuestions} · {formaterDuree(r.dureeSecondes)}</span>
        </div>
      )}
    </Fin>
  )
}

function Fin({ icone, titre, texte, danger = false, children }) {
  return (
    <section className="salle-fin">
      <span className={`icone-tuile icone-tuile-grande${danger ? ' icone-tuile-erreur' : ''}`}><Icone nom={icone} taille={32} /></span>
      <h1>{titre}</h1>
      <p>{texte}</p>
      {children}
      <Link to="/profil/examens" className="bouton bouton-pilule">Retour à mes examens</Link>
    </section>
  )
}
