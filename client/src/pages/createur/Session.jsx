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
import { LIBELLES_APPAREILS } from '../../outils/appareil.js'
import { exporterCsv, exporterExcel, exporterPdf } from '../../outils/export.js'
import { pluriel } from '../../outils/format.js'
import { LIBELLES_INCIDENT } from '../../outils/incidents.js'

const RAFRAICHISSEMENT = 2000      // le tableau se met à jour toutes les 2 secondes
const STATUTS = { EN_COURS: 'En cours', TERMINE: 'Terminé', EXCLU: 'Exclu' }

// Le tableau de bord en direct d'une session : code, lien et QR code à projeter, classement qui bouge
export function Session() {
  const { id } = useParams()
  const { donnees, erreur, chargement, recharger } = useApi(`/createur/sessions/${id}`)
  const action = useEnvoi()
  const [copie, setCopie] = useState(false)
  const ouverte = donnees?.session.ouverte

  // Tant que la session est ouverte, on redemande l'état régulièrement (useApi garde l'ancien pendant ce temps)
  useEffect(() => {
    if (!ouverte) return undefined
    const minuteur = setInterval(recharger, RAFRAICHISSEMENT)
    return () => clearInterval(minuteur)
  }, [ouverte, recharger])

  const lien = donnees ? `${window.location.origin}/rejoindre/${donnees.session.code}` : ''
  const qr = useMemo(() => {
    if (!lien) return null
    const q = qrcode(0, 'M')
    q.addData(lien)
    q.make()
    return q.createDataURL(8, 2)
  }, [lien])

  if (chargement && !donnees) return <Chargement />
  if (erreur && !donnees) return <><LienRetour to="/createur/sessions">Sessions</LienRetour><MessageErreur erreur={erreur} reessayer={recharger} /></>
  const { session, participants } = donnees
  const local = ['localhost', '127.0.0.1'].includes(window.location.hostname)

  function copier() {
    navigator.clipboard.writeText(lien).then(() => { setCopie(true); setTimeout(() => setCopie(false), 2000) }).catch(() => {})
  }
  function projeter() {
    document.querySelector('.session-direct')?.requestFullscreen?.().catch(() => {})
  }
  function exporter(format) {
    const lignes = participants.map((p) => ({
      joueur: p.nom, invite: true, score: p.score, bonnesReponses: p.bonnesReponses, nombreQuestions: session.nombreQuestions,
      dureeSecondes: p.dureeSecondes ?? 0, termineeLe: p.termineeLe ?? p.commenceeLe,
      statut: STATUTS[p.statut], incidents: [LIBELLES_APPAREILS[p.appareil], ...p.incidents.map((i) => LIBELLES_INCIDENT[i.type])].join(' ; '),
    }))
    const titre = `${session.titre} (session ${session.code})`
    if (format === 'csv') exporterCsv(lignes, titre, { examen: true })
    if (format === 'excel') exporterExcel(lignes, titre, { examen: true })
    if (format === 'pdf') exporterPdf(lignes, titre, 'score', { examen: true })
  }

  return (
    <>
      <LienRetour to="/createur/sessions">Sessions</LienRetour>
      <MessageErreur erreur={action.erreur} />

      <div className="session-direct">
        <div className="session-rejoindre">
          <div className="session-code-bloc">
            <span className="sur-titre">{ouverte ? 'Rejoignez sur' : 'Session fermée'}</span>
            <strong className="session-url">{window.location.host}/rejoindre</strong>
            <span className="session-code" aria-label={`Code ${session.code}`}>{session.code.slice(0, 3)} {session.code.slice(3)}</span>
            <span className="session-titre">{session.titre}</span>
            <span className="appareils-mini">
              {session.appareils.map((a) => <span key={a}><Icone nom={a} taille={16} /> {LIBELLES_APPAREILS[a]}</span>)}
              {session.surveillee && <span><Icone nom="surveille" taille={16} /> Surveillée</span>}
            </span>
          </div>
          {qr && <img className="session-qr" src={qr} alt={`QR code pour rejoindre : ${lien}`} />}
        </div>

        <div className="session-classement">
          <div className="session-classement-entete">
            <h2><Icone nom="participants" taille={22} /> {pluriel(participants.length, 'participant')}</h2>
            {ouverte && <span className="pastille-direct"><i /> En direct</span>}
          </div>
          {participants.length === 0 ? (
            <EtatVide icone="direct" titre="En attente des participants" texte="Ils apparaîtront ici dès qu’ils auront rejoint." />
          ) : (
            <ol className="tableau-direct">
              {participants.map((p, i) => (
                <li key={p.id} className={`ligne-direct statut-${p.statut.toLowerCase()}`}>
                  <span className="ligne-rang">{i + 1}</span>
                  <span className="ligne-nom">
                    <strong>{p.nom}</strong>
                    <small>
                      <Icone nom={p.appareil} taille={13} /> {STATUTS[p.statut]}
                      {p.incidents.length > 0 && ` · ${LIBELLES_INCIDENT[p.incidents[0].type]}`}
                    </small>
                  </span>
                  <span className="ligne-progression" aria-label={`${p.repondues} sur ${session.nombreQuestions} questions`}>
                    <span style={{ width: `${(p.repondues / session.nombreQuestions) * 100}%` }} />
                  </span>
                  <span className="ligne-score">{p.score}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="carte session-outils">
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={copier}><Icone nom="copier" taille={16} /> {copie ? 'Lien copié' : 'Copier le lien'}</button>
        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={projeter}><Icone nom="projeter" taille={16} /> Projeter en plein écran</button>
        <div className="exports">
          <span>Exporter la liste</span>
          {['csv', 'excel', 'pdf'].map((f) => (
            <button key={f} type="button" className="bouton bouton-secondaire bouton-petit" disabled={!participants.length} onClick={() => exporter(f)}>
              <Icone nom={f === 'csv' ? 'telecharger' : f} taille={16} /> {f === 'csv' ? 'CSV' : f === 'excel' ? 'Excel' : 'PDF'}
            </button>
          ))}
        </div>
        {ouverte && (
          <button type="button" className="bouton bouton-danger bouton-petit" disabled={action.envoi}
            onClick={() => window.confirm('Fermer la session ? Plus personne ne pourra la rejoindre.') && action.envoyer(() => api.post(`/createur/sessions/${id}/fermer`)).then(recharger).catch(() => {})}>
            Fermer la session
          </button>
        )}
      </div>
      {local && ouverte && (
        <p className="alerte alerte-info">
          Vous êtes sur « localhost » : les téléphones des élèves ne peuvent pas joindre cette adresse. Lancez le client avec
          {' '}<code>npm run dev:client:reseau</code> et ouvrez cette page avec l’adresse « Network » affichée (même Wi-Fi), ou utilisez le site en ligne.
        </p>
      )}
    </>
  )
}
