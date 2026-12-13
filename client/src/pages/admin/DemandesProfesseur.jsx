import { useState } from 'react'
import { api, parametres } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Segments } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { ZoneTexte } from '../../composants/ZoneTexte.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'

const FILTRES = [
  { valeur: 'EN_ATTENTE', libelle: 'En attente' },
  { valeur: 'ACCEPTEE', libelle: 'Acceptées' },
  { valeur: 'REFUSEE', libelle: 'Refusées' },
  { valeur: 'TOUTES', libelle: 'Toutes' },
]
const BADGES = {
  EN_ATTENTE: ['statut-soumis', 'En attente'],
  ACCEPTEE: ['statut-publie', 'Acceptée'],
  REFUSEE: ['statut-refuse', 'Refusée'],
}

// Les demandes de compte professeur : accepter donne le rôle Créateur, refuser exige un motif
export function DemandesProfesseur() {
  const [statut, setStatut] = useState('EN_ATTENTE')
  const liste = useApi(`/admin/demandes-professeur${parametres({ statut })}`)
  const action = useEnvoi()
  const [refus, setRefus] = useState(null)        // { id, motif }

  function decider(id, corps) {
    action.envoyer(() => api.patch(`/admin/demandes-professeur/${id}`, corps))
      .then(() => { setRefus(null); liste.recharger() }).catch(() => {})
  }
  function accepter(d) {
    if (!window.confirm(`Donner les droits de professeur à ${d.pseudo} ? Un e-mail le prévient.`)) return
    decider(d.id, { decision: 'ACCEPTEE' })
  }

  const demandes = liste.donnees ?? []
  return (
    <>
      <EnTetePage titre="Demandes professeur" resume="Les professeurs qui demandent à créer des quiz, des examens et des sessions. Accepter leur donne le rôle Créateur." />
      <div className="barre-outils">
        <Segments libelle="Filtrer par statut" valeur={statut} options={FILTRES} changer={setStatut} />
        {liste.donnees && <span className="liste-compte">{pluriel(demandes.length, 'demande')}</span>}
      </div>
      <MessageErreur erreur={action.erreur ?? liste.erreur} reessayer={liste.erreur ? liste.recharger : undefined} />
      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees && demandes.length === 0 && (
        <EtatVide icone="verifie" titre="Aucune demande" texte={statut === 'EN_ATTENTE' ? 'Rien à traiter pour le moment.' : 'Aucune demande avec ce statut.'} />
      )}
      {demandes.length > 0 && (
        <ul className="grille-cartes">
          {demandes.map((d) => {
            const [classe, libelle] = BADGES[d.statut]
            return (
              <li key={d.id} className="carte-element demande-prof">
                <div className="carte-element-haut">
                  <div className="carte-element-titre">
                    <strong>{d.pseudo}</strong>
                    <small>{d.email}</small>
                  </div>
                  <span className={`badge ${classe}`}>{libelle}</span>
                </div>
                <dl className="demande-infos">
                  <dt>Établissement</dt><dd>{d.etablissement}</dd>
                  <dt>Matière</dt><dd>{d.matiere}</dd>
                  <dt>Message</dt><dd className="demande-message">{d.message}</dd>
                  {d.lien && (<><dt>Preuve</dt><dd><a href={d.lien} target="_blank" rel="noopener noreferrer nofollow">{d.lien}</a></dd></>)}
                  {d.motifRefus && (<><dt>Motif du refus</dt><dd>{d.motifRefus}</dd></>)}
                </dl>
                <div className="carte-element-meta">
                  <span>Demandée le {formaterDateCourte(d.creeLe)}</span>
                  {d.traiteeLe && <span>Traitée le {formaterDateCourte(d.traiteeLe)}{d.traiteePar ? ` par ${d.traiteePar}` : ''}</span>}
                  {!d.actif && <span className="badge statut-refuse">Compte désactivé</span>}
                </div>
                {d.statut === 'EN_ATTENTE' && (
                  refus?.id === d.id ? (
                    <form className="demande-refus" onSubmit={(e) => { e.preventDefault(); decider(d.id, { decision: 'REFUSEE', motif: refus.motif }) }}>
                      <ZoneTexte label="Motif du refus (envoyé par e-mail)" rows={2} required minLength={3} maxLength={500} autoFocus
                        value={refus.motif} onChange={(e) => setRefus({ id: d.id, motif: e.target.value })} />
                      <div className="carte-actions">
                        <button type="submit" className="bouton bouton-petit danger" disabled={action.envoi}>Refuser</button>
                        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setRefus(null)}>Annuler</button>
                      </div>
                    </form>
                  ) : (
                    <div className="carte-actions">
                      <button type="button" className="bouton bouton-petit bouton-citron" disabled={action.envoi} onClick={() => accepter(d)}>Accepter</button>
                      <button type="button" className="bouton bouton-lien danger" disabled={action.envoi} onClick={() => setRefus({ id: d.id, motif: '' })}>Refuser</button>
                    </div>
                  )
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
