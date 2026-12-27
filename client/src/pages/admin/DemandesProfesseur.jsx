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
import { t } from '../../outils/langue.js'

const FILTRES = [
  { valeur: 'EN_ATTENTE', libelle: t('En attente') },
  { valeur: 'ACCEPTEE', libelle: t('Acceptées') },
  { valeur: 'REFUSEE', libelle: t('Refusées') },
  { valeur: 'TOUTES', libelle: t('Toutes') },
]
const BADGES = {
  EN_ATTENTE: ['statut-soumis', t('En attente')],
  ACCEPTEE: ['statut-publie', t('Acceptée')],
  REFUSEE: ['statut-refuse', t('Refusée')],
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
    if (!window.confirm(t('Accepter la demande de {pseudo} ? Son compte professeur est créé (ou son compte joueur le devient) et un e-mail le prévient.', { pseudo: d.pseudo }))) return
    decider(d.id, { decision: 'ACCEPTEE' })
  }
  function renvoyer(d) {
    action.envoyer(() => api.post(`/admin/demandes-professeur/${d.id}/activation`))
      .then(() => { liste.recharger(); window.alert(t('Nouveau lien d’activation envoyé à {email}.', { email: d.email })) }).catch(() => {})
  }

  const demandes = liste.donnees ?? []
  return (
    <>
      <EnTetePage titre={t('Demandes professeur')} resume={t('Accepter crée le compte professeur (ou fait de son compte joueur un compte professeur) et lui envoie par e-mail le lien pour l’activer.')} />
      <div className="barre-outils">
        <Segments libelle={t('Filtrer par statut')} valeur={statut} options={FILTRES} changer={setStatut} />
        {liste.donnees && <span className="liste-compte">{pluriel(demandes.length, 'demande')}</span>}
      </div>
      <MessageErreur erreur={action.erreur ?? liste.erreur} reessayer={liste.erreur ? liste.recharger : undefined} />
      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees && demandes.length === 0 && (
        <EtatVide icone="verifie" titre={t('Aucune demande')} texte={statut === 'EN_ATTENTE' ? t('Rien à traiter pour le moment.') : t('Aucune demande avec ce statut.')} />
      )}
      {demandes.length > 0 && (
        <ul className="grille-cartes">
          {demandes.map((d) => {
            const [classe, libelle] = BADGES[d.statut]
            return (
              <li key={d.id} className="carte-element demande-prof">
                <div className="carte-element-haut">
                  <div className="carte-element-titre">
                    <strong>{d.pseudoCompte ?? d.pseudo}</strong>
                    <small>{d.email}</small>
                  </div>
                  <span className={`badge ${classe}`}>{libelle}</span>
                </div>
                <dl className="demande-infos">
                  <dt>{t('Établissement')}</dt><dd>{d.etablissement}</dd>
                  <dt>{t('Matière')}</dt><dd>{d.matiere}</dd>
                  <dt>{t('Message')}</dt><dd className="demande-message">{d.message}</dd>
                  {d.lien && (<><dt>{t('Preuve')}</dt><dd><a href={d.lien} target="_blank" rel="noopener noreferrer nofollow">{d.lien}</a></dd></>)}
                  {d.motifRefus && (<><dt>{t('Motif du refus')}</dt><dd>{d.motifRefus}</dd></>)}
                </dl>
                <div className="carte-element-meta">
                  <span>{t('Demandée le')}{' '}{formaterDateCourte(d.creeLe)}</span>
                  {d.traiteeLe && <span>{t('Traitée le')}{' '}{formaterDateCourte(d.traiteeLe)}{d.traiteePar ? ` par ${d.traiteePar}` : ''}</span>}
                  {d.actif === false && <span className="badge statut-refuse">{t('Compte désactivé')}</span>}
                  {d.aActiver && <span className="badge statut-soumis">{t('Compte pas encore activé')}</span>}
                </div>
                {d.aActiver && (
                  <div className="carte-actions">
                    <button type="button" className="bouton bouton-lien" disabled={action.envoi} onClick={() => renvoyer(d)}>{t('Renvoyer le lien d’activation')}</button>
                  </div>
                )}
                {d.statut === 'EN_ATTENTE' && (
                  refus?.id === d.id ? (
                    <form className="demande-refus" onSubmit={(e) => { e.preventDefault(); decider(d.id, { decision: 'REFUSEE', motif: refus.motif }) }}>
                      <ZoneTexte label={t('Motif du refus (envoyé par e-mail)')} rows={2} required minLength={3} maxLength={500} autoFocus
                        value={refus.motif} onChange={(e) => setRefus({ id: d.id, motif: e.target.value })} />
                      <div className="carte-actions">
                        <button type="submit" className="bouton bouton-petit danger" disabled={action.envoi}>{t('Refuser')}</button>
                        <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setRefus(null)}>{t('Annuler')}</button>
                      </div>
                    </form>
                  ) : (
                    <div className="carte-actions">
                      <button type="button" className="bouton bouton-petit bouton-citron" disabled={action.envoi} onClick={() => accepter(d)}>{t('Accepter')}</button>
                      <button type="button" className="bouton bouton-lien danger" disabled={action.envoi} onClick={() => setRefus({ id: d.id, motif: '' })}>{t('Refuser')}</button>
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
