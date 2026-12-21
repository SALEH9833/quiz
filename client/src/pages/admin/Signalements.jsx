import { useState } from 'react'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'

// Les messages signalés (privés ou de classe) : on classe le signalement, et on efface le message si besoin.
// Pour un compte qui insiste, « Utilisateurs » permet de le désactiver.
export function Signalements() {
  const liste = useApi('/admin/signalements')
  const action = useEnvoi()
  const [tous, setTous] = useState(false)
  const vus = (liste.donnees ?? []).filter((s) => tous || !s.traite)
  const traiter = (s, effacerMessage) => {
    if (effacerMessage && !window.confirm(`Effacer le message de ${s.auteur} ?`)) return
    action.envoyer(() => api.patch(`/admin/signalements/${s.id}`, { effacerMessage })).then(liste.recharger).catch(() => {})
  }
  return (
    <>
      <EnTetePage titre="Signalements" resume="Les messages que des utilisateurs ont signalés. Classez le signalement, effacez le message, ou désactivez le compte dans « Utilisateurs »." />
      <MessageErreur erreur={liste.erreur ?? action.erreur} reessayer={liste.recharger} />
      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees && (
        <label className="case">
          <input type="checkbox" checked={tous} onChange={(e) => setTous(e.target.checked)} /> Afficher aussi les signalements déjà traités
        </label>
      )}
      {liste.donnees && vus.length === 0 && <EtatVide icone="verifie" titre="Rien à traiter" texte="Aucun message signalé pour l’instant." />}
      {vus.length > 0 && (
        <>
          <p className="liste-compte">{pluriel(vus.length, 'signalement')}</p>
          <ul className="liste-avis-admin">
            {vus.map((s) => (
              <li key={s.id} className={`carte-avis${s.traite ? '' : ' en-attente'}`}>
                <p className="meta">
                  <span className={`badge ${s.traite ? 'statut-publie' : 'statut-soumis'}`}>{s.traite ? 'Traité' : 'À traiter'}</span>{' '}
                  {s.type === 'CLASSE' ? `Discussion de la classe ${s.classe}` : 'Message privé'} · signalé par <strong>{s.signalePar}</strong> le {formaterDateCourte(s.creeLe)}
                </p>
                <p><strong>Motif :</strong> <span dir="auto">{s.motif}</span></p>
                <blockquote className="message-signale" dir="auto">{s.efface ? 'Message effacé' : s.texte}</blockquote>
                <p className="meta">Écrit par <strong>{s.auteur}</strong>{s.auteurActif ? '' : ' (compte désactivé)'} le {formaterDateCourte(s.envoyeLe)}</p>
                {!s.traite && (
                  <div className="liste-annonces-actions">
                    <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={() => traiter(s, false)}>
                      <Icone nom="verifie" taille={14} /> Rien à faire
                    </button>
                    <button type="button" className="bouton bouton-danger bouton-petit" disabled={action.envoi} onClick={() => traiter(s, true)}>
                      <Icone nom="supprimer" taille={14} /> Effacer le message
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
