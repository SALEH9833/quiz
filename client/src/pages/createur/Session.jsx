import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router'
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
import { LIBELLES_APPAREILS } from '../../outils/appareil.js'
import { exporterCsv, exporterExcel, exporterPdf } from '../../outils/export.js'
import { formaterDuree, pluriel } from '../../outils/format.js'
import { LIBELLES_INCIDENT } from '../../outils/incidents.js'

const RAFRAICHISSEMENT = 2000      // l'écran se met à jour toutes les 2 secondes
const STATUTS = { ATTENTE: 'Dans la salle', EN_COURS: 'En cours', TERMINE: 'Terminé', EXCLU: 'Exclu' }

// Une session en direct, en trois temps, comme Wayground :
// 1. salle d'attente (code + QR code, on peut retirer quelqu'un)  2. test lancé (classement en direct)
// 3. terminé (podium des 3 meilleurs, tricheurs, liste complète à exporter)
export function Session() {
  const { id } = useParams()
  const { donnees, erreur, chargement, recharger } = useApi(`/createur/sessions/${id}`)
  const action = useEnvoi()
  const etape = donnees?.session.etape

  // Tant que la session n'est pas terminée, on redemande l'état régulièrement
  useEffect(() => {
    if (!etape || etape === 'TERMINEE') return undefined
    const minuteur = setInterval(recharger, RAFRAICHISSEMENT)
    return () => clearInterval(minuteur)
  }, [etape, recharger])

  if (chargement && !donnees) return <Chargement />
  if (erreur && !donnees) return <><LienRetour to="/createur/sessions">Sessions</LienRetour><MessageErreur erreur={erreur} reessayer={recharger} /></>
  const { session, participants } = donnees
  const agir = (appel, confirmation) => {
    if (confirmation && !window.confirm(confirmation)) return
    action.envoyer(appel).then(recharger).catch(() => {})
  }

  return (
    <>
      <LienRetour to="/createur/sessions">Sessions</LienRetour>
      <MessageErreur erreur={action.erreur} />
      {etape === 'TERMINEE'
        ? <Resultats session={session} participants={participants} />
        : <Direct session={session} participants={participants} agir={agir} envoi={action.envoi} />}
    </>
  )
}

function Direct({ session, participants, agir, envoi }) {
  const [copie, setCopie] = useState(false)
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
    navigator.clipboard.writeText(lien).then(() => { setCopie(true); setTimeout(() => setCopie(false), 2000) }).catch(() => {})
  }
  const projeter = () => document.querySelector('.session-direct')?.requestFullscreen?.().catch(() => {})

  return (
    <>
      <div className="session-direct">
        <div className="session-rejoindre">
          <div className="session-code-bloc">
            <span className="sur-titre">Rejoignez sur</span>
            <strong className="session-url">{window.location.host}/rejoindre</strong>
            <span className="session-code" aria-label={`Code ${session.code}`}>{session.code.slice(0, 3)} {session.code.slice(3)}</span>
            <span className="session-titre">{session.titre}</span>
            <span className="appareils-mini">
              {session.appareils.length === 3
                ? <span><Icone nom="participants" taille={16} /> Tous les appareils</span>
                : <span><Icone nom={session.appareils[0]} taille={16} /> {LIBELLES_APPAREILS[session.appareils[0]]} seulement</span>}
              {session.surveillee && <span><Icone nom="surveille" taille={16} /> Surveillée</span>}
            </span>
          </div>
          <img className="session-qr" src={qr} alt={`QR code pour rejoindre : ${lien}`} />
        </div>

        <div className="session-classement">
          <div className="session-classement-entete">
            <h2><Icone nom="participants" taille={22} /> {pluriel(participants.length, 'participant')}</h2>
            {attente
              ? <span className="pastille-attente">Salle d’attente</span>
              : <span className="pastille-direct"><i /> Test en cours</span>}
          </div>

          {participants.length === 0 && (
            <EtatVide icone="direct" titre="En attente des participants" texte="Ils apparaîtront ici dès qu’ils auront rejoint avec le code." />
          )}

          {attente && participants.length > 0 && (
            <ul className="grille-persos grille-persos-hote">
              {participants.map((p) => (
                <li key={p.id}>
                  <Personnage graine={p.avatar} taille={64} nom={p.nom} reaction={p.reaction} cleReaction={p.reactionLe} />
                  <span className="perso-nom"><Icone nom={p.appareil} taille={13} /> {p.nom}</span>
                  <button type="button" className="retirer" disabled={envoi} title={`Retirer ${p.nom}`} aria-label={`Retirer ${p.nom}`}
                    onClick={() => agir(() => api.supprimer(`/createur/sessions/${session.id}/participants/${p.id}`), `Retirer ${p.nom} de la session ?`)}>
                    <Icone nom="supprimer" taille={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!attente && participants.length > 0 && (
            <ol className="tableau-direct">
              {participants.map((p, i) => (
                <li key={p.id} className={`ligne-direct statut-${p.statut.toLowerCase()}`}>
                  <span className="ligne-rang">{p.exclu || !p.partieId ? '–' : i + 1}</span>
                  <span className="ligne-nom ligne-avec-perso">
                    <Personnage graine={p.avatar} taille={36} nom={p.nom} />
                    <span>
                      <strong>{p.nom}</strong>
                      <small>
                        <Icone nom={p.appareil} taille={13} /> {STATUTS[p.statut]}
                        {p.incidents.length > 0 && ` · ${LIBELLES_INCIDENT[p.incidents[0].type]}`}
                      </small>
                    </span>
                  </span>
                  <span className="ligne-progression" aria-label={`${p.repondues} sur ${session.nombreQuestions} questions`}>
                    <span style={{ width: `${((p.repondues ?? 0) / session.nombreQuestions) * 100}%` }} />
                  </span>
                  <span className="ligne-score">{p.score}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="carte session-outils">
        {attente ? (
          <button type="button" className="bouton bouton-pilule bouton-citron" disabled={envoi || participants.length === 0}
            onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/lancer`), `Lancer le test pour ${pluriel(participants.length, 'participant')} ?`)}>
            <Icone nom="jouer" taille={16} /> Lancer le test
          </button>
        ) : (
          <button type="button" className="bouton bouton-pilule bouton-danger" disabled={envoi}
            onClick={() => agir(() => api.post(`/createur/sessions/${session.id}/fermer`), 'Terminer la session et afficher le podium ? Les tests en cours s’arrêteront.')}>
            Terminer et afficher le podium
          </button>
        )}
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={copier}><Icone nom="copier" taille={16} /> {copie ? 'Lien copié' : 'Copier le lien'}</button>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={projeter}><Icone nom="projeter" taille={16} /> Projeter en plein écran</button>
        {attente && <span className="aide">Vous pouvez retirer un participant (doublon, intrus) tant que le test n’est pas lancé.</span>}
      </div>

      {local && (
        <p className="alerte alerte-info">
          Vous êtes sur « localhost » : les téléphones des élèves ne peuvent pas joindre cette adresse. Lancez le client avec
          {' '}<code>npm run dev:client:reseau</code> et ouvrez cette page avec l’adresse « Network » affichée (même Wi-Fi), ou utilisez le site en ligne.
        </p>
      )}
    </>
  )
}

// La fin : podium des 3 meilleurs (hors exclus), puis les écarts, puis la liste complète
function Resultats({ session, participants }) {
  const joueurs = participants.filter((p) => p.partieId)
  const classes = joueurs.filter((p) => !p.exclu)
  const tricheurs = joueurs.filter((p) => p.exclu || p.incidents.length > 0)
  const podium = classes.slice(0, 3).map((p) => ({ pseudo: p.nom, score: p.score, graine: p.avatar }))

  function exporter(format) {
    const lignes = participants.map((p) => ({
      joueur: p.nom, invite: true, score: p.score, bonnesReponses: p.bonnesReponses ?? 0, nombreQuestions: session.nombreQuestions,
      dureeSecondes: p.dureeSecondes ?? 0, termineeLe: p.termineeLe ?? p.rejointLe,
      statut: p.partieId ? STATUTS[p.statut] : 'N’a pas commencé',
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
        <p className="sur-titre">Session {session.code} terminée</p>
        <h1>{session.titre}</h1>
        <p className="resume">{pluriel(joueurs.length, 'participant')} · {pluriel(tricheurs.length, 'écart signalé', 'écarts signalés')}</p>
      </header>

      {podium.length > 0
        ? <section className="carte session-podium"><PodiumJoueurs lignes={podium} unite="pts" /></section>
        : <EtatVide icone="trophee" titre="Pas de podium" texte="Personne n’a joué à cette session." />}

      {tricheurs.length > 0 && (
        <section className="carte carte-triche">
          <h2 className="titre-carte"><Icone nom="alerte" taille={18} /> Écarts détectés</h2>
          <ul className="liste-triche">
            {tricheurs.map((p) => (
              <li key={p.id}>
                <Personnage graine={p.avatar} taille={32} nom={p.nom} />
                <strong>{p.nom}</strong>
                <span className={`badge ${p.exclu ? 'statut-refuse' : 'statut-soumis'}`}>{p.exclu ? 'Exclu' : 'Signalé'}</span>
                <span>{p.incidents.map((i) => `${new Date(i.survenuLe).toLocaleTimeString('fr-FR')} ${LIBELLES_INCIDENT[i.type]}`).join(' · ')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="carte">
        <div className="titre-actions">
          <h2 className="titre-carte">Classement complet</h2>
          <div className="exports">
            <span>Exporter la liste</span>
            {['csv', 'excel', 'pdf'].map((f) => (
              <button key={f} type="button" className="bouton bouton-secondaire bouton-petit" disabled={!participants.length} onClick={() => exporter(f)}>
                <Icone nom={f === 'csv' ? 'telecharger' : f} taille={16} /> {f === 'csv' ? 'CSV' : f === 'excel' ? 'Excel' : 'PDF'}
              </button>
            ))}
          </div>
        </div>
        <ol className="tableau-direct">
          {participants.map((p) => (
            <li key={p.id} className={`ligne-direct statut-${p.statut.toLowerCase()}`}>
              <span className="ligne-rang">{p.partieId && !p.exclu ? classes.indexOf(p) + 1 : '–'}</span>
              <span className="ligne-nom ligne-avec-perso">
                <Personnage graine={p.avatar} taille={36} nom={p.nom} />
                <span>
                  <strong>{p.nom}</strong>
                  <small><Icone nom={p.appareil} taille={13} /> {p.partieId ? STATUTS[p.statut] : 'N’a pas commencé'}
                    {p.dureeSecondes != null && ` · ${formaterDuree(p.dureeSecondes)}`}</small>
                </span>
              </span>
              <span className="ligne-reussite">{p.bonnesReponses ?? 0} / {session.nombreQuestions}</span>
              <span className="ligne-score">{p.score}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
