import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import qrcode from 'qrcode-generator'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { LienRetour } from '../../composants/LienRetour.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { Personnage } from '../../composants/Personnage.jsx'
import { PodiumJoueurs } from '../../composants/PodiumJoueurs.jsx'
import { ChoixChrono } from '../../composants/ChoixChrono.jsx'
import { QuestionDirect } from './QuestionDirect.jsx'
import { SuiviDevoir } from './SuiviDevoir.jsx'
import { etapesDirect } from '../../outils/etapesDirect.js'
import { ORDRES, derouleDe, estAsonRythme, reglagesDeroule } from '../../outils/deroule.js'
import { ChoixOrdreQuestions } from '../../composants/ChoixOrdreQuestions.jsx'
import { ChoixAppareils } from '../../composants/ChoixAppareils.jsx'
import { LIBELLES_APPAREILS, listeAppareils } from '../../outils/appareil.js'
import { exporterCsv, exporterExcel, exporterPdf } from '../../outils/export.js'
import { formaterDuree, pluriel } from '../../outils/format.js'
import { LIBELLES_INCIDENT } from '../../outils/incidents.js'
import { copierTexte } from '../../outils/pressePapiers.js'
import { formaterPoints, noteSur20 } from '../../outils/note.js'
import { LOCALE, t, forme } from '../../outils/langue.js'

const RAFRAICHISSEMENT = 2000      // l'écran se met à jour toutes les 2 secondes
const RAFRAICHISSEMENT_DIRECT = 1000   // en direct (même question pour tous) : chaque seconde
const STATUTS = { ATTENTE: t('Dans la salle'), EN_COURS: t('En cours'), TERMINE: t('Terminé'), EXCLU: t('Exclu') }

// Une session en direct, en trois temps, comme Wayground :
// 1. salle d'attente (code + QR code, on peut retirer quelqu'un)  2. test lancé (classement en direct)
// 3. terminé (podium des 3 meilleurs, tricheurs, liste complète à exporter)
export function Session() {
  const { id } = useParams()
  const { donnees, erreur, chargement, recharger } = useApi(`/createur/sessions/${id}`)
  const action = useEnvoi()
  const naviguer = useNavigate()
  const etape = donnees?.session.etape
  const enDirect = donnees?.session.ordreAleatoire === false
  const [voir, setVoir] = useState(lireVoirTriche)

  // Tant que la session n'est pas terminée, on redemande l'état régulièrement
  useEffect(() => {
    if (!etape || etape === 'TERMINEE') return undefined
    const minuteur = setInterval(recharger, enDirect ? RAFRAICHISSEMENT_DIRECT : RAFRAICHISSEMENT)
    return () => clearInterval(minuteur)
  }, [etape, enDirect, recharger])

  if (chargement && !donnees) return <Chargement />
  if (erreur && !donnees) return <><LienRetour to="/createur/sessions">{t('Sessions')}</LienRetour><MessageErreur erreur={erreur} reessayer={recharger} /></>
  const { session, participants, connectes } = donnees
  const agir = (appel, confirmation) => {
    if (confirmation && !window.confirm(confirmation)) return
    action.envoyer(appel).then(recharger).catch(() => {})
  }

  return (
    <>
      <div className="session-barre">
        <LienRetour to="/createur/sessions">{t('Sessions')}</LienRetour>
        <label className="interrupteur" title={t('La détection continue ; seul l’affichage change (utile en projetant)')}>
          <input type="checkbox" role="switch" checked={voir} onChange={(e) => { setVoir(e.target.checked); ecrireVoirTriche(e.target.checked) }} />
          <span className="interrupteur-piste" aria-hidden="true" />
          {t('Afficher l’anti-triche')}
        </label>
      </div>
      <MessageErreur erreur={action.erreur} />
      {etape === 'TERMINEE'
        ? <Resultats session={session} participants={participants} voir={voir} envoi={action.envoi}
            effacer={() => {
              if (!window.confirm(t('Effacer cette session de l’historique ? Ses résultats seront perdus (exportez-les avant si besoin).'))) return
              action.envoyer(() => api.supprimer(`/createur/sessions/${session.id}`)).then(() => naviguer('/createur/sessions')).catch(() => {})
            }} />
        : <Direct session={session} direct={donnees.direct} participants={participants} connectes={connectes} agir={agir} envoi={action.envoi} voir={voir} />}
    </>
  )
}

function Direct({ session, direct, participants, connectes, agir, envoi, voir }) {
  const [copie, setCopie] = useState(false)
  const [ajout, setAjout] = useState(null)          // « +10 s pour tout le monde » : confirmation brève
  const [appareilsOuverts, setAppareilsOuverts] = useState(false)
  const [derouleOuvert, setDerouleOuvert] = useState(false)
  const pause = Boolean(session.enPauseLe)
  const demandes = participants.filter((p) => p.retour === 'EN_ATTENTE')
  const lien = `${window.location.origin}/rejoindre/${session.code}`
  const qr = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(lien)
    q.make()
    return q.createDataURL(8, 2)
  }, [lien])
  const attente = session.etape === 'ATTENTE'
  const local = ['localhost', '127.0.0.1'].includes(window.location.hostname)

  function copier() {
    copierTexte(lien).then(() => { setCopie(true); setTimeout(() => setCopie(false), 2000) }).catch(() => {})
  }
  // +10 s : sans confirmation (il faut pouvoir cliquer vite, plusieurs fois de suite)
  function ajouterTemps() {
    agir(async () => {
      const r = await api.post(`/createur/sessions/${session.id}/temps`, { secondes: 10 })
      setAjout(r)
      clearTimeout(ajouterTemps.minuteur)
      ajouterTemps.minuteur = setTimeout(() => setAjout(null), 2500)
    })
  }
  // Plein écran : la question en cours, les boutons pour piloter et les élèves (projeté au tableau)
  const projeter = () => document.querySelector('.session-projection')?.requestFullscreen?.().catch(() => {})

  // Devoir à la maison : pas de salle d'attente ni de pilotage, le suivi des élèves et la date limite
  if (session.devoir) {
    return <SuiviDevoir session={session} participants={participants} agir={agir} envoi={envoi} voir={voir}
      lien={lien} qr={qr} copier={copier} copie={copie} />
  }

  // Test lancé : une autre interface, faite pour piloter la classe
  if (!attente) {
    return (
      <Pilotage session={session} direct={direct} participants={participants} connectes={connectes} agir={agir} envoi={envoi}
        voir={voir} ajouterTemps={ajouterTemps} ajout={ajout} lien={lien} qr={qr} copier={copier} copie={copie} />
    )
  }

  return (
    <>
      <div className="session-projection">
      {/* En direct : la question en cours tout en haut, pour toute la classe, au-dessus des élèves */}
      {direct && <QuestionDirect direct={direct} session={session} agir={agir} envoi={envoi} />}
      <div className={`session-direct${attente ? '' : ' session-lancee'}`}>
        {/* Le code et le QR code ne servent qu'avant le lancement */}
        {attente && <div className="session-rejoindre">
          <div className="session-code-bloc">
            <span className="sur-titre">{t('Rejoignez sur')}</span>
            <strong className="session-url">{window.location.host}{'/rejoindre'}</strong>
            <span className="session-code" aria-label={`Code ${session.code}`}>{session.code.slice(0, 3)} {session.code.slice(3)}</span>
            <span className="session-titre">{session.titre}</span>
            <span className="appareils-mini">
              {session.appareils.length === 3
                ? <span><Icone nom="participants" taille={16} />{' '}{t('Tous les appareils')}</span>
                : <span>{session.appareils.map((a) => <Icone key={a} nom={a} taille={16} />)} {listeAppareils(session.appareils)}{' '}{t('seulement')}</span>}
              {session.surveillee && (
                <span><Icone nom="surveille" taille={16} /> {session.avertissements
                  ? t('Exclusion après {v1}', { v1: pluriel(session.avertissements, 'avertissement') })
                  : t('Exclusion immédiate')}</span>
              )}
              {session.ordreAleatoire === false && <span><Icone nom="direct" taille={16} />{' '}{t('En direct, même question pour tous')}{session.pilote ? t(', vous pilotez') : ''}</span>}
              {session.ordreAleatoire !== false && <span><Icone nom="melange" taille={16} />{' '}{session.melanger ? t('Questions mélangées pour chaque élève') : t('Questions dans l’ordre du quiz')}</span>}
              {session.sansCorrection && <span><Icone nom="masque" taille={16} />{' '}{t('Sans correction : l’élève ne voit ni juste/faux, ni ses points')}</span>}
            </span>
          </div>
          <img className="session-qr" src={qr} alt={t('QR code pour rejoindre : {lien}', { lien })} />
        </div>}

        <div className="session-classement">
          <div className="session-classement-entete">
            <h2>
              <Icone nom="participants" taille={22} /> {pluriel(participants.length, 'participant')}
              {participants.length > 0 && (
                <span className="compteur-connectes" title={t('Connectés en ce moment')}>
                  <i aria-hidden="true" /> {pluriel(connectes, 'connecté')}
                </span>
              )}
            </h2>
            {!attente && session.retardataires && (
              <span className="code-discret" title={t('Entrées ouvertes : un retardataire peut encore rejoindre')}>{t('Code')}{' '}{session.code.slice(0, 3)} {session.code.slice(3)}</span>
            )}
            {attente
              ? <span className="pastille-attente">{t('Salle d’attente')}</span>
              : (
                <span className="entete-direct">
                  {session.pilote && session.ordreAleatoire === false && (
                    <ChoixChrono compact valeur={session.chrono ?? null} desactive={envoi}
                      changer={(chrono) => agir(() => api.patch(`/createur/sessions/${session.id}`, { chrono }))} />
                  )}
                  {(!session.pilote || (direct?.phase === 'QUESTION' && direct?.chrono !== null)) && <button type="button" className="bouton bouton-pilule bouton-citron bouton-petit bouton-temps" disabled={envoi} onClick={ajouterTemps}
                    title={session.ordreAleatoire === false ? t('Ajoute 10 secondes à la question en cours (cliquez encore si ça ne suffit pas)') : t('Ajoute 10 secondes à la question en cours de chaque élève (cliquez encore si ça ne suffit pas)')}>
                    <Icone nom="chrono" taille={16} />{' '}{t('+10 s')}
                  </button>}
                  <button type="button" className="bouton bouton-pilule bouton-secondaire bouton-petit" disabled={envoi}
                    title={pause ? t('Relancer les chronos de tous') : t('Geler les chronos de tous (pour expliquer, ou un souci)')}
                    onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/${pause ? 'reprendre' : 'pause'}`))}>
                    <Icone nom={pause ? 'jouer' : 'pause'} taille={16} /> {pause ? t('Reprendre') : t('Pause')}
                  </button>
                  {pause
                    ? <span className="pastille-pause">{t('En pause')}</span>
                    : <span className="pastille-direct"><i />{' '}{t('Test en cours')}</span>}
                </span>
              )}
          </div>
          {!attente && (ajout || session.tempsAjoute > 0) && (
            <p className={`temps-ajoute${ajout ? ' temps-ajoute-flash' : ''}`} role="status">
              {ajout
                ? <>{t('+{s} s pour tout le monde · {total} ajoutées en tout', { s: ajout.ajoute, total: formaterDuree(ajout.total) })}</>
                : <>{formaterDuree(session.tempsAjoute)}{' '}{t('ajoutées depuis le lancement')}</>}
            </p>
          )}

          {demandes.length > 0 && (
            <ul className="demandes-retour" aria-label={t('Demandes de retour')}>
              {demandes.map((p) => (
                <li key={p.id}>
                  <Personnage graine={p.avatar} taille={30} nom={p.nom} />
                  <span>{p.nom}{' '}{t('demande à revenir au test')}</span>
                  <button type="button" className="bouton bouton-petit bouton-citron" disabled={envoi}
                    onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/participants/${p.id}/retour`, { decision: 'ACCEPTE' }))}>
                    {t('Accepter')}
                  </button>
                  <button type="button" className="bouton bouton-petit bouton-secondaire" disabled={envoi}
                    onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/participants/${p.id}/retour`, { decision: 'REFUSE' }))}>
                    {t('Refuser')}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {participants.length === 0 && (
            <EtatVide icone="direct" titre={t('En attente des participants')} texte={t('Ils apparaîtront ici dès qu’ils auront rejoint avec le code.')} />
          )}

          {attente && participants.length > 0 && (
            <ul className="grille-persos grille-persos-hote">
              {participants.map((p) => (
                <li key={p.id} className={p.doublon ? 'perso-doublon' : undefined}>
                  <Personnage graine={p.avatar} taille={64} nom={p.nom} reaction={p.reaction} cleReaction={p.reactionLe} />
                  <span className="perso-nom"><EnLigne p={p} /> <Icone nom={p.appareil} taille={13} /> {p.nom}</span>
                  {p.doublon && <span className="badge-doublon" title={t('Ce nom ressemble à un autre : même élève connecté deux fois ?')}>{t('doublon ?')}</span>}
                  {!p.appareilAutorise && <span className="badge-appareil" title={t('Son appareil n’est plus autorisé : il ne pourra pas commencer')}>{t('mauvais appareil')}</span>}
                  <button type="button" className="retirer" disabled={envoi} title={`Retirer ${p.nom}`} aria-label={`Retirer ${p.nom}`}
                    onClick={() => agir(() => api.supprimer(`/createur/sessions/${session.id}/participants/${p.id}`), t('Retirer {nom} de la session ?', { nom: p.nom }))}>
                    <Icone nom="supprimer" taille={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!attente && participants.length > 0 && (
            <CartesEleves participants={participants} nombre={session.nombreQuestions} voir={voir} rythme={session.ordreAleatoire !== false}
              envoi={envoi} autoriser={(p) => agir(() => api.post(`/createur/sessions/${session.id}/participants/${p.id}/reprise`),
                t('Autoriser {nom} à reprendre son test ? {v1}', { nom: p.nom, v1: p.exclu ? 'Il revient où il en était.' : 'Rouvrir le test ne comptera pas comme un écart.' }))} />
          )}
        </div>
      </div>


      </div>

      {!attente && voir && <FilAlertes participants={participants} surveillee={session.surveillee} avertissements={session.avertissements} />}

      <div className="carte session-outils">
        {attente ? (
          <button type="button" className="bouton bouton-pilule bouton-citron" disabled={envoi || participants.length === 0}
            onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/lancer`), t('Lancer le test pour {v1} ?', { v1: pluriel(participants.length, 'participant') }))}>
            <Icone nom="jouer" taille={16} />{' '}{t('Lancer le test')}
          </button>
        ) : (
          <button type="button" className="bouton bouton-pilule bouton-danger" disabled={envoi}
            onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/fermer`), t('Terminer la session et afficher le podium ? Les tests en cours s’arrêteront.'))}>
            {t('Terminer et afficher le podium')}
          </button>
        )}
        {attente && (
          <button type="button" className="bouton bouton-secondaire bouton-petit" aria-expanded={appareilsOuverts} onClick={() => setAppareilsOuverts((o) => !o)}>
            <Icone nom="participants" taille={16} />{' '}{t('Changer les appareils')}
          </button>
        )}
        {attente && (
          <button type="button" className="bouton bouton-secondaire bouton-petit" aria-expanded={derouleOuvert} onClick={() => setDerouleOuvert((o) => !o)}>
            <Icone nom="direct" taille={16} />{' '}{t('Changer le déroulé')}
          </button>
        )}
        {!attente && (
          <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={envoi}
            title={session.retardataires ? t('Plus personne de nouveau ne pourra entrer') : t('Un élève en retard pourra encore entrer avec le code')}
            onClick={() => agir(() => api.patch(`/createur/sessions/${session.id}`, { retardataires: !session.retardataires }))}>
            <Icone nom={session.retardataires ? 'cadenas' : 'participants'} taille={16} /> {session.retardataires ? t('Fermer les entrées') : t('Accepter les retardataires')}
          </button>
        )}
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={copier}><Icone nom="copier" taille={16} /> {copie ? t('Lien copié') : t('Copier le lien')}</button>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={projeter}><Icone nom="projeter" taille={16} />{' '}{t('Projeter en plein écran')}</button>
        {attente && <span className="aide">{t('Retirez un participant (doublon, intrus) avec sa croix tant que le test n’est pas lancé.')}</span>}
        {attente && derouleOuvert && (
          <fieldset className="choix-mode choix-ordre choix-deroule-salle">
            <legend>{t('Déroulé (modifiable jusqu’au lancement)')}</legend>
            {ORDRES.map((x) => (
              <label key={x.valeur} className={`choix-mode-option${derouleDe(session) === x.valeur ? ' actif' : ''}`}>
                <input type="radio" name="deroule-salle" disabled={envoi} checked={derouleDe(session) === x.valeur}
                  onChange={() => agir(() => api.patch(`/createur/sessions/${session.id}`, reglagesDeroule(x.valeur)))} />
                <span className="icone-tuile"><Icone nom={x.icone} /></span>
                <span><strong>{x.libelle}</strong><small>{x.aide}</small></span>
              </label>
            ))}
            {derouleDe(session) === 'PILOTE' && (
              <ChoixChrono valeur={session.chrono ?? null} desactive={envoi}
                changer={(chrono) => agir(() => api.patch(`/createur/sessions/${session.id}`, { chrono }))} />
            )}
            {estAsonRythme(derouleDe(session)) && (
              <ChoixOrdreQuestions valeur={Boolean(session.melanger)} desactive={envoi}
                changer={(melanger) => agir(() => api.patch(`/createur/sessions/${session.id}`, { melanger }))} />
            )}
          </fieldset>
        )}
        {!attente && session.pilote && (
          <span className="aide">{session.chrono === null ? t('Sans chrono : chaque question attend toute la classe.') : t('Chrono : {v1} par question. Un changement compte dès la question suivante.', { v1: formaterDuree(session.chrono) })}</span>
        )}
        {!attente && (
          <span className="aide">{session.retardataires ? t('Entrées ouvertes : un élève en retard peut encore rejoindre.') : t('Entrées fermées : plus personne de nouveau ne rejoint pendant le test.')}</span>
        )}
        {attente && appareilsOuverts && (
          <ChoixAppareils appareils={session.appareils} desactive={envoi} titre={t('Appareils autorisés (modifiable jusqu’au lancement)')}
            changer={(appareils) => agir(() => api.patch(`/createur/sessions/${session.id}`, { appareils }))} />
        )}
      </div>

      {local && (
        <p className="alerte alerte-info">
          {t('Vous êtes sur « localhost » : les téléphones des élèves ne peuvent pas joindre cette adresse. Lancez le client avec')}
          {' '}<code>npm run dev:client:reseau</code>{' '}{t('et ouvrez cette page avec l’adresse « Network » affichée (même Wi-Fi), ou utilisez le site en ligne.')}
        </p>
      )}
    </>
  )
}

// ---------- Test lancé : l'interface de pilotage ----------
// En haut : le code pour les retardataires et les demandes d'accès. Au centre : la question (en direct).
// Dessous : les élèves. En bas de l'écran, toujours visible : les grosses commandes (et des raccourcis clavier).
function Pilotage({ session, direct, participants, connectes, agir, envoi, voir, ajouterTemps, ajout, lien, qr, copier, copie }) {
  const [qrOuvert, setQrOuvert] = useState(false)
  const enDirect = session.ordreAleatoire === false && Boolean(direct)
  const pause = Boolean(session.enPauseLe)
  const demandesAcces = participants.filter((p) => p.statut === 'DEMANDE')
  const demandesRetour = participants.filter((p) => p.retour === 'EN_ATTENTE')
  const eleves = participants.filter((p) => p.statut !== 'DEMANDE' && p.statut !== 'REFUSE')
  const etapes = enDirect ? etapesDirect(direct, session, agir) : null
  const plusDeTemps = !session.pilote || (direct?.phase === 'QUESTION' && direct?.chrono !== null)
  const projeter = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.querySelector('.session-projection')?.requestFullscreen?.().catch(() => {})
  }
  const basculerPause = () => agir(() => api.post(`/createur/sessions/${session.id}/${pause ? 'reprendre' : 'pause'}`))
  const deciderAcces = (p, decision) => agir(() => api.post(`/createur/sessions/${session.id}/participants/${p.id}/acces`, { decision }))
  const toutAccepter = () => agir(async () => {
    for (const p of demandesAcces) await api.post(`/createur/sessions/${session.id}/participants/${p.id}/acces`, { decision: 'ACCEPTE' })
  })

  // Raccourcis : Espace ou → = l'étape suivante, P = pause, + = 10 s de plus, F = plein écran
  const touche = useEffectEvent((e) => {
    if (e.target.closest?.('input, select, textarea, button, a') || e.ctrlKey || e.metaKey || e.altKey) return
    if ((e.key === ' ' || e.key === 'ArrowRight') && etapes && !pause && !envoi) { e.preventDefault(); etapes.principal.agir() }
    else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); basculerPause() }
    else if (e.key === '+' && plusDeTemps && !envoi) { e.preventDefault(); ajouterTemps() }
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); projeter() }
  })
  useEffect(() => {
    const ecouter = (e) => touche(e)
    document.addEventListener('keydown', ecouter)
    return () => document.removeEventListener('keydown', ecouter)
  }, [])

  return (
    <div className="session-projection pilotage">
      <header className="pilotage-haut">
        <div className="pilotage-titre">
          <span className={pause ? 'pastille-pause' : 'pastille-direct'}>{pause ? t('En pause') : <><i />{' '}{t('Test en cours')}</>}</span>
          <h1>{session.titre}</h1>
        </div>
        {/* Le code reste affiché : un élève en retard peut encore demander à entrer */}
        <div className="pilotage-code">
          <span className="pilotage-code-texte">
            <small>{t('Rejoindre sur')}{' '}{window.location.host}{'/rejoindre'}</small>
            <strong aria-label={`Code ${session.code}`}>{session.code.slice(0, 3)} {session.code.slice(3)}</strong>
          </span>
          <button type="button" className="bouton-rond" aria-expanded={qrOuvert} title={t('Afficher le QR code')} aria-label={t('Afficher le QR code')} onClick={() => setQrOuvert((o) => !o)}>
            <Icone nom="qrcode" taille={20} />
          </button>
          <button type="button" className="bouton-rond" title={copie ? t('Lien copié') : t('Copier le lien')} aria-label={t('Copier le lien')} onClick={copier}>
            <Icone nom={copie ? 'juste' : 'copier'} taille={18} />
          </button>
          {qrOuvert && (
            <div className="pilotage-qr" role="dialog" aria-label={t('QR code pour rejoindre')}>
              <img src={qr} alt={t('QR code pour rejoindre : {lien}', { lien })} />
              <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setQrOuvert(false)}>{t('Fermer')}</button>
            </div>
          )}
        </div>
        <div className="pilotage-compteurs">
          <span><Icone nom="participants" taille={18} /> <strong>{eleves.length}</strong>{' '}{forme(eleves.length, 'élève')}</span>
          <span className="compteur-connectes" title={t('Connectés en ce moment')}><i aria-hidden="true" /> {pluriel(connectes, 'connecté')}</span>
        </div>
      </header>

      {/* Un élève en retard demande à entrer : accepter ou refuser, en un clic */}
      {demandesAcces.length > 0 && (
        <section className="pilotage-demandes" aria-live="polite" aria-label={t('Demandes pour rejoindre')}>
          <h2><Icone nom="participants" taille={18} /> {demandesAcces.length === 1 ? t('1 élève demande à rejoindre') : t('{length} élèves demandent à rejoindre', { length: demandesAcces.length })}</h2>
          <ul>
            {demandesAcces.map((p) => (
              <li key={p.id}>
                <Personnage graine={p.avatar} taille={34} nom={p.nom} />
                <strong>{p.nom}</strong>
                <small><Icone nom={p.appareil} taille={12} /> {enDirect ? t('rattrapera les questions déjà passées') : t('commencera son test')}</small>
                <button type="button" className="bouton bouton-pilule bouton-citron bouton-petit" disabled={envoi} onClick={() => deciderAcces(p, 'ACCEPTE')}>
                  <Icone nom="juste" taille={14} />{' '}{t('Accepter')}
                </button>
                <button type="button" className="bouton bouton-pilule bouton-secondaire bouton-petit" disabled={envoi} onClick={() => deciderAcces(p, 'REFUSE')}>
                  {t('Refuser')}
                </button>
              </li>
            ))}
          </ul>
          {demandesAcces.length > 1 && (
            <button type="button" className="bouton bouton-pilule bouton-citron" disabled={envoi} onClick={toutAccepter}>{t('Tout accepter')}</button>
          )}
        </section>
      )}
      {demandesRetour.length > 0 && (
        <ul className="demandes-retour" aria-label={t('Demandes de retour')}>
          {demandesRetour.map((p) => (
            <li key={p.id}>
              <Personnage graine={p.avatar} taille={30} nom={p.nom} />
              <span>{p.nom}{' '}{t('demande à revenir au test')}</span>
              <button type="button" className="bouton bouton-petit bouton-citron" disabled={envoi}
                onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/participants/${p.id}/retour`, { decision: 'ACCEPTE' }))}>{t('Accepter')}</button>
              <button type="button" className="bouton bouton-petit bouton-secondaire" disabled={envoi}
                onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/participants/${p.id}/retour`, { decision: 'REFUSE' }))}>{t('Refuser')}</button>
            </li>
          ))}
        </ul>
      )}

      {enDirect && <QuestionDirect direct={direct} session={session} agir={agir} envoi={envoi} actions={false} />}

      <section className="pilotage-eleves" aria-label={t('Les élèves')}>
        <h2 className="pilotage-sous-titre"><Icone nom="trophee" taille={20} />{' '}{t('Classement en direct')}</h2>
        {eleves.length === 0
          ? <EtatVide icone="participants" titre={t('Aucun élève')} texte={t('Les élèves acceptés apparaîtront ici.')} />
          : <CartesEleves participants={eleves} nombre={session.nombreQuestions} voir={voir} rythme={!enDirect} envoi={envoi}
              autoriser={(p) => agir(() => api.post(`/createur/sessions/${session.id}/participants/${p.id}/reprise`),
                t('Autoriser {nom} à reprendre son test ? {v1}', { nom: p.nom, v1: p.exclu ? 'Il revient où il en était.' : 'Rouvrir le test ne comptera pas comme un écart.' }))} />}
      </section>

      {voir && <FilAlertes participants={eleves} surveillee={session.surveillee} avertissements={session.avertissements} />}

      {(ajout || session.tempsAjoute > 0) && (
        <p className={`temps-ajoute${ajout ? ' temps-ajoute-flash' : ''}`} role="status">
          {ajout ? <>{t('+{s} s pour tout le monde · {total} ajoutées en tout', { s: ajout.ajoute, total: formaterDuree(ajout.total) })}</> : <>{formaterDuree(session.tempsAjoute)}{' '}{t('ajoutées depuis le lancement')}</>}
        </p>
      )}

      {/* Les commandes, toujours en bas de l'écran : grosses, faciles à toucher, dans l'ordre où on s'en sert */}
      <nav className="pilotage-commandes" aria-label={t('Commandes du test')}>
        <div className="pilotage-etat">
          {enDirect ? (
            <>
              <strong>{t('Question')}{' '}{direct.rang} / {direct.nombre}</strong>
              <span>{direct.phase === 'QUESTION' ? t('{repondus} / {actifs} ont répondu', { repondus: direct.repondus, actifs: direct.actifs }) : direct.phase === 'CORRECTION' ? t('Correction affichée') : t('Classement affiché')}</span>
            </>
          ) : (
            <><strong>{t('À leur rythme')}</strong><span>{eleves.filter((p) => p.statut === 'TERMINE').length} / {eleves.length}{' '}{t('ont fini')}</span></>
          )}
        </div>
        {etapes && (
          <div className="pilotage-principal">
            <button type="button" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={envoi || pause} onClick={etapes.principal.agir}>
              <Icone nom={etapes.principal.icone} taille={20} /> {etapes.principal.libelle}
            </button>
            {etapes.classement && (
              <button type="button" className="bouton bouton-pilule bouton-secondaire" disabled={envoi || pause} onClick={etapes.classement.agir}>
                <Icone nom={etapes.classement.icone} taille={18} />{' '}{t('Classement')}
              </button>
            )}
          </div>
        )}
        <div className="pilotage-outils">
          {plusDeTemps && (
            <button type="button" className="bouton-commande" disabled={envoi} onClick={ajouterTemps} title={t('Ajouter 10 secondes (touche +)')}>
              <Icone nom="chrono" taille={20} /><span>{t('+10 s')}</span>
            </button>
          )}
          <button type="button" className={`bouton-commande${pause ? ' actif' : ''}`} disabled={envoi} onClick={basculerPause} title={t('Pause (touche P)')}>
            <Icone nom={pause ? 'jouer' : 'pause'} taille={20} /><span>{pause ? t('Reprendre') : t('Pause')}</span>
          </button>
          {session.pilote && enDirect && (
            <ChoixChrono compact valeur={session.chrono ?? null} desactive={envoi}
              changer={(chrono) => agir(() => api.patch(`/createur/sessions/${session.id}`, { chrono }))} />
          )}
          <button type="button" className="bouton-commande" onClick={projeter} title={t('Plein écran (touche F)')}>
            <Icone nom="projeter" taille={20} /><span>{t('Plein écran')}</span>
          </button>
          <button type="button" className={`bouton-commande${session.retardataires ? ' actif' : ''}`} disabled={envoi}
            title={session.retardataires ? t('Les retardataires entrent sans demander : cliquer pour leur faire demander l’accès') : t('Les retardataires demandent l’accès : cliquer pour les laisser entrer sans demander')}
            onClick={() => agir(() => api.patch(`/createur/sessions/${session.id}`, { retardataires: !session.retardataires }))}>
            <Icone nom={session.retardataires ? 'participants' : 'cadenas'} taille={20} /><span>{session.retardataires ? t('Entrée libre') : t('Sur demande')}</span>
          </button>
          <button type="button" className="bouton-commande bouton-commande-fin" disabled={envoi}
            onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/fermer`), t('Terminer la session et afficher le podium ? Les tests en cours s’arrêteront.'))}>
            <Icone nom="trophee" taille={20} /><span>{t('Terminer')}</span>
          </button>
        </div>
        <p className="pilotage-raccourcis" aria-hidden="true"><kbd>Espace</kbd>{' '}{t('suite ·')}{' '}<kbd>P</kbd>{' '}{t('pause ·')}{' '}<kbd>+</kbd>{' '}{t('10 s ·')}{' '}<kbd>F</kbd>{' '}{t('plein écran')}</p>
      </nav>
    </div>
  )
}

// Pendant le test : une petite carte par élève, avec son rang, son score et sa progression.
// Le plus grand score est toujours en haut ; à score égal, celui qui a fini passe devant. Les exclus en bas.
// Quand un élève en dépasse un autre, les cartes glissent à leur nouvelle place.
const ORDRE_STATUT = { TERMINE: 0, EN_COURS: 1, ATTENTE: 2, EXCLU: 3 }
function trierCartes(participants) {
  return [...participants].sort((a, b) => (a.statut === 'EXCLU') - (b.statut === 'EXCLU')
    || (b.score ?? 0) - (a.score ?? 0)
    || (ORDRE_STATUT[a.statut] ?? 2) - (ORDRE_STATUT[b.statut] ?? 2)
    || (b.repondues ?? 0) - (a.repondues ?? 0)
    || a.nom.localeCompare(b.nom))
}

// Animation « FLIP » : chaque carte part de son ancienne place et glisse jusqu'à la nouvelle
function useGlissement(cles) {
  const refs = useRef(new Map())
  const avant = useRef(new Map())
  const signature = cles.join('|')
  useLayoutEffect(() => {
    const positions = new Map()
    for (const [cle, el] of refs.current) if (el) positions.set(cle, el.getBoundingClientRect())
    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    for (const [cle, pos] of positions) {
      const ancienne = avant.current.get(cle)
      const el = refs.current.get(cle)
      if (!ancienne || !el || reduit) continue
      const dx = ancienne.left - pos.left
      const dy = ancienne.top - pos.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: 600, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
      if (dy > 0) el.animate([{ boxShadow: '0 0 0 3px var(--citron)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1400 })
    }
    avant.current = positions
  }, [signature])
  return (cle) => (el) => { if (el) refs.current.set(cle, el); else refs.current.delete(cle) }
}

function CartesEleves({ participants, nombre, voir, rythme, envoi, autoriser }) {
  const cartes = trierCartes(participants)
  const lier = useGlissement(cartes.map((p) => p.id))
  return (
    <ol className="cartes-eleves" aria-label={t('Classement et progression des élèves')}>
      {cartes.map((p, i) => {
        const repondues = p.repondues ?? 0
        const bonnes = p.bonnesReponses ?? 0
        const fausses = p.faussesReponses ?? 0
        const n = Math.max(1, nombre)
        const derniere = p.derniereReponse
        const flash = derniere?.recente
          ? (derniere.correcte === null ? 'sondage' : derniere.correcte ? 'juste' : 'faux') : null
        return (
          <li key={p.id} ref={lier(p.id)} className={`carte-eleve statut-${p.statut.toLowerCase()}${voir && signale(p) ? ' statut-signale' : ''}${flash ? ` flash-${flash}` : ''}${i < 3 && p.statut !== 'EXCLU' && (p.score ?? 0) > 0 ? ` podium-${i + 1}` : ''}`}>
            <div className="carte-eleve-haut">
              <span className="carte-eleve-rang" aria-label={`Rang ${i + 1}`}>{p.statut === 'EXCLU' ? '–' : i + 1}</span>
              <Personnage graine={p.avatar} taille={40} nom={p.nom} />
              <div className="carte-eleve-nom">
                <strong><EnLigne p={p} /> {p.nom}</strong>
                <small><Icone nom={p.appareil} taille={12} /> {STATUTS[p.statut]}{voir && <> <BadgeTriche p={p} /></>}</small>
              </div>
              <span className="carte-eleve-score">{p.score}<small>{' '}{t('pts')}</small></span>
            </div>
            <div className="carte-eleve-progression">
              {/* Vert à gauche : les bonnes réponses ; rouge à droite : les fausses ; le reste : à venir */}
              <span className="barre-resultats" role="img" aria-label={t('{bonnes}, {fausses}, sur {nombre}', { bonnes: pluriel(bonnes, 'juste'), fausses: pluriel(fausses, 'fausse'), nombre })}>
                <span className="barre-justes" style={{ width: `${(bonnes / n) * 100}%` }} />
                <span className="barre-fausses" style={{ width: `${(fausses / n) * 100}%` }} />
              </span>
              <span className="carte-eleve-etape">
                {p.statut === 'TERMINE' ? t('Fini') : rythme && p.statut === 'EN_COURS' ? `Question ${Math.min(repondues + 1, nombre)} / ${nombre}` : `${repondues} / ${nombre}`}
              </span>
            </div>
            {p.aRattraper > 0 && p.statut === 'EN_COURS' && (
              <span className="carte-eleve-rattrape" title={t('Arrivé en retard : il joue les questions déjà passées, puis rejoint la classe')}>
                <Icone nom="eclair" taille={12} />{' '}{t('Rattrape : encore {questions}', { questions: pluriel(p.aRattraper, 'question') })}
              </span>
            )}
            <div className="carte-eleve-bilan" aria-hidden="true">
              <span className="bilan-juste"><Icone nom="juste" taille={12} /> {bonnes}</span>
              <span className="bilan-faux"><Icone nom="faux" taille={12} /> {fausses}</span>
            </div>
            {/* Connexion perdue (hors ligne pendant son test) ou exclu sans demande en cours : le professeur l'autorise à reprendre */}
            {((p.statut === 'EN_COURS' && !p.enLigne) || (p.statut === 'EXCLU' && p.retour !== 'EN_ATTENTE' && p.retour !== 'REFUSE')) && (
              <button type="button" className="bouton bouton-secondaire bouton-petit carte-eleve-reprise" disabled={envoi} onClick={() => autoriser(p)}>
                <Icone nom="jouer" taille={14} />{' '}{t('Autoriser à reprendre')}
              </button>
            )}
            {flash && (
              <span key={derniere.le} className="carte-eleve-flash" role="status">
                <Icone nom={flash === 'juste' ? 'juste' : flash === 'faux' ? 'faux' : 'graphique'} taille={14} />
                {flash === 'juste' ? t('Juste') : flash === 'faux' ? t('Faux') : t('A voté')}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

// Point vert : son navigateur s'est manifesté il y a moins de 10 s ; gris : page fermée, téléphone verrouillé, réseau coupé
function EnLigne({ p }) {
  return <i className={`point-en-ligne${p.enLigne ? ' en-ligne' : ''}`} title={p.enLigne ? t('Connecté') : t('Déconnecté')} aria-label={p.enLigne ? t('Connecté') : t('Déconnecté')} role="img" />
}

// La fin : podium des 3 meilleurs (hors exclus), puis les écarts, puis la liste complète
function Resultats({ session, participants, voir, envoi, effacer }) {
  const joueurs = participants.filter((p) => p.partieId)
  const classes = joueurs.filter((p) => !p.exclu)
  const tricheurs = joueurs.filter((p) => p.exclu || p.incidents.length > 0)
    .sort((a, b) => Number(b.exclu) - Number(a.exclu) || b.incidents.length - a.incidents.length)
  const podium = classes.slice(0, 3).map((p) => ({ pseudo: p.nom, score: p.score, graine: p.avatar }))

  function exporter(format) {
    const lignes = participants.map((p) => ({
      joueur: p.nom, invite: true, score: p.score, bonnesReponses: p.bonnesReponses ?? 0, nombreQuestions: session.nombreNotees ?? session.nombreQuestions,
      pointsObtenus: p.partieId ? p.pointsObtenus : null, pointsTotal: p.partieId ? session.pointsTotal : null,
      dureeSecondes: p.dureeSecondes ?? 0, termineeLe: p.termineeLe ?? p.rejointLe,
      statut: p.partieId ? STATUTS[p.statut] : t('N’a pas commencé'),
      incidents: [LIBELLES_APPAREILS[p.appareil], ...p.incidents.map((i) => LIBELLES_INCIDENT[i.type])].join(' ; '),
    }))
    const titre = `${session.titre} (session ${session.code})`
    if (format === 'csv') exporterCsv(lignes, titre, { examen: true })
    if (format === 'excel') exporterExcel(lignes, titre, { examen: true })
    if (format === 'pdf') exporterPdf(lignes, titre, 'score', { examen: true })
  }

  return (
    <div className="session-resultats">
      <header className="session-resultats-entete">
        <p className="sur-titre">{t('Session')}{' '}{session.code}{' '}{t('terminée')}</p>
        <h1>{session.titre}</h1>
        <p className="resume">
          {pluriel(joueurs.length, 'participant')}
          {voir && ` · ${tricheurs.length === 0 ? 'aucune triche détectée' : pluriel(tricheurs.length, 'tricheur signalé', 'tricheurs signalés')}`}
        </p>
        <button type="button" className="bouton bouton-danger bouton-petit" disabled={envoi} onClick={effacer}>
          <Icone nom="supprimer" taille={15} />{' '}{t('Effacer cette session')}
        </button>
      </header>

      {podium.length > 0
        ? <section className="carte session-podium"><PodiumJoueurs lignes={podium} unite="pts" /></section>
        : <EtatVide icone="trophee" titre={t('Pas de podium')} texte={t('Personne n’a joué à cette session.')} />}

      <div className={`resultats-duo${voir ? '' : ' resultats-seul'}`}>
      {voir && <Tricheurs participants={tricheurs} />}

      <section className="carte carte-classement">
        <div className="titre-actions">
          <h2 className="titre-carte">{t('Classement complet')}</h2>
          <div className="exports">
            <span>{t('Exporter la liste')}</span>
            {['csv', 'excel', 'pdf'].map((f) => (
              <button key={f} type="button" className="bouton bouton-secondaire bouton-petit" disabled={!participants.length} onClick={() => exporter(f)}>
                <Icone nom={f === 'csv' ? 'telecharger' : f} taille={16} /> {f === 'csv' ? t('CSV') : f === 'excel' ? t('Excel') : t('PDF')}
              </button>
            ))}
          </div>
        </div>
        <ol className="tableau-direct">
          {participants.map((p) => (
            <li key={p.id} className={`ligne-direct statut-${p.statut.toLowerCase()}${voir && signale(p) ? ' statut-signale' : ''}`}>
              <span className="ligne-rang">{p.partieId && !p.exclu ? classes.indexOf(p) + 1 : '–'}</span>
              <span className="ligne-nom ligne-avec-perso">
                <Personnage graine={p.avatar} taille={36} nom={p.nom} />
                <span>
                  <strong>{p.nom} {voir && <BadgeTriche p={p} />}</strong>
                  <small><Icone nom={p.appareil} taille={13} /> {p.partieId ? STATUTS[p.statut] : t('N’a pas commencé')}
                    {p.dureeSecondes != null && ` · ${formaterDuree(p.dureeSecondes)}`}</small>
                </span>
              </span>
              <span className="ligne-reussite">{p.bonnesReponses ?? 0} / {session.nombreNotees ?? session.nombreQuestions}
                {p.partieId && session.pointsTotal > 0 && <small className="ligne-note">{formaterPoints(noteSur20(p.pointsObtenus, session.pointsTotal))} / 20</small>}</span>
              <span className="ligne-score">{p.score}</span>
            </li>
          ))}
        </ol>
      </section>
      </div>
    </div>
  )
}

// ---------- Anti-triche ----------
// Afficher ou cacher l'anti-triche (par exemple pendant la projection) : retenu sur ce navigateur
const CLE_VOIR = 'quiz.sessions.voirTriche'
function lireVoirTriche() {
  try { return localStorage.getItem(CLE_VOIR) !== 'non' } catch { return true }
}
function ecrireVoirTriche(voir) {
  try { localStorage.setItem(CLE_VOIR, voir ? 'oui' : 'non') } catch { /* stockage indisponible : tant pis */ }
}

const heure = (date) => new Date(date).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const signale = (p) => !p.exclu && p.incidents.length > 0

function BadgeTriche({ p }) {
  if (p.exclu) return <span className="badge-triche badge-exclu">{t('Exclu')}</span>
  if (!p.incidents.length) return null
  return <span className="badge-triche"><Icone nom="alerte" taille={12} /> {pluriel(p.incidents.length, 'alerte')}</span>
}

// Pendant le test : chaque écart apparaît ici dès qu'il arrive (le plus récent en haut)
function FilAlertes({ participants, surveillee, avertissements = 0 }) {
  const alertes = participants
    .flatMap((p) => p.incidents.map((i) => ({ ...i, p })))
    .sort((a, b) => new Date(b.survenuLe) - new Date(a.survenuLe))
  return (
    <section className={`carte fil-alertes${alertes.length ? ' fil-actif' : ''}`} aria-live="polite">
      <div className="fil-entete">
        <h2 className="titre-carte"><Icone nom="surveille" taille={18} />{' '}{t('Anti-triche')}</h2>
        <span className="aide">
          {!surveillee ? t('Session libre : les écarts sont signalés, l’élève continue.')
            : avertissements ? t('Session surveillée : {v1}, puis exclusion.', { v1: avertissements === 1 ? '1 avertissement' : `${avertissements} avertissements` })
              : t('Session surveillée : un écart exclut l’élève.')}
        </span>
        {alertes.length > 0 && <span className="compteur-alertes">{pluriel(alertes.length, 'alerte')}</span>}
      </div>
      {alertes.length === 0 ? (
        <p className="fil-vide"><Icone nom="juste" taille={16} />{' '}{t('Aucun écart détecté pour l’instant.')}</p>
      ) : (
        <ul className="fil-liste">
          {alertes.slice(0, 8).map((a) => (
            <li key={`${a.p.id}-${a.survenuLe}-${a.type}`} className={a.exclusion ? 'fil-exclusion' : ''}>
              <time>{heure(a.survenuLe)}</time>
              <Personnage graine={a.p.avatar} taille={30} nom={a.p.nom} />
              <span><strong>{a.p.nom}</strong> {LIBELLES_INCIDENT[a.type]}</span>
              {a.exclusion && <span className="badge-triche badge-exclu">{t('Exclu')}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// À la fin : qui a triché, quoi, combien de fois et quand
function Tricheurs({ participants }) {
  if (participants.length === 0) {
    return (
      <section className="carte carte-sans-triche">
        <Icone nom="verifie" taille={22} />
        <div><h2 className="titre-carte">{t('Aucune triche détectée')}</h2><p>{t('Personne n’a quitté le test, changé d’onglet ou essayé de copier.')}</p></div>
      </section>
    )
  }
  return (
    <section className="carte carte-triche">
      <h2 className="titre-carte"><Icone nom="alerte" taille={18} />{' '}{t('Tricheurs (')}{participants.length})</h2>
      <ul className="liste-tricheurs">
        {participants.map((p) => {
          const parType = Object.entries(Object.groupBy(p.incidents, (i) => i.type))
          return (
            <li key={p.id} className={p.exclu ? 'tricheur-exclu' : ''}>
              <Personnage graine={p.avatar} taille={48} nom={p.nom} />
              <div className="tricheur-corps">
                <div className="tricheur-titre">
                  <strong>{p.nom}</strong>
                  <BadgeTriche p={p} />
                  {p.exclu && <span className="aide">{t('score gelé à')}{' '}{p.score}{' '}{t('pts, hors podium')}</span>}
                </div>
                <div className="tricheur-types">
                  {parType.map(([type, liste]) => (
                    <span key={type} className="puce-type">{LIBELLES_INCIDENT[type]}{liste.length > 1 && <b>{t('×')}{liste.length}</b>}</span>
                  ))}
                </div>
                <ol className="tricheur-chrono">
                  {p.incidents.map((i) => (
                    <li key={i.survenuLe + i.type}><time>{heure(i.survenuLe)}</time> {LIBELLES_INCIDENT[i.type]}{i.exclusion && t(' → exclu')}</li>
                  ))}
                </ol>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
