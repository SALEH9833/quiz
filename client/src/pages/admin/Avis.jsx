import { useState } from 'react'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { EtatVide } from '../../composants/EtatVide.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { Etoiles } from '../../composants/SectionAvis.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'
import { t } from '../../outils/langue.js'

const ROLES = { JOUEUR: t('Joueur'), CREATEUR: t('Professeur'), ADMIN: t('Équipe'), VISITEUR: t('Sans compte') }
const FILTRES = [['nouveaux', t('Nouveaux')], ['publies', t('Publiés')], ['retires', t('Retirés')], ['tous', t('Tous')]]

// Les avis sur le site : publiés tout de suite sur l'accueil. On relit les nouveaux, on garde, on retire ou on supprime.
export function Avis() {
  const liste = useApi('/admin/avis')
  const action = useEnvoi()
  const [filtre, setFiltre] = useState('nouveaux')
  const tous = liste.donnees ?? []
  const nouveaux = tous.filter((a) => !a.vu)
  const vus = { nouveaux, publies: tous.filter((a) => a.publie), retires: tous.filter((a) => !a.publie), tous }[filtre]

  const decider = (a, corps) => action.envoyer(() => api.patch(`/admin/avis/${a.id}`, corps)).then(liste.recharger).catch(() => {})
  function supprimer(a) {
    if (!window.confirm(t('Supprimer l’avis de {auteur} ?', { auteur: a.auteur }))) return
    action.envoyer(() => api.supprimer(`/admin/avis/${a.id}`)).then(liste.recharger).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre={t('Avis')} resume={t('Les avis envoyés depuis l’accueil, avec ou sans compte, sont publiés tout de suite. Relisez les nouveaux : gardez-les, ou retirez ceux qui ne vont pas.')} />
      <MessageErreur erreur={liste.erreur ?? action.erreur} reessayer={liste.recharger} />
      {liste.chargement && !liste.donnees && <Chargement />}

      {liste.donnees && (
        <div className="filtres-boutons onglets-quiz" role="tablist" aria-label={t('Filtrer les avis')}>
          {FILTRES.map(([cle, libelle]) => (
            <button key={cle} type="button" role="tab" aria-selected={filtre === cle} className={`pastille-bouton${filtre === cle ? ' actif' : ''}`} onClick={() => setFiltre(cle)}>
              {libelle}{cle === 'nouveaux' && nouveaux.length > 0 ? ` (${nouveaux.length})` : ''}
            </button>
          ))}
        </div>
      )}
      {liste.donnees && vus.length === 0 && (
        <EtatVide icone="note" titre={filtre === 'nouveaux' ? t('Rien de nouveau') : t('Aucun avis')} texte={t('Les nouveaux avis arrivent ici : ils sont déjà sur l’accueil.')} />
      )}
      {vus.length > 0 && (
        <>
          <p className="liste-compte">{pluriel(vus.length, 'avis', 'avis')}</p>
          <ul className="liste-avis-admin">
            {vus.map((a) => (
              <li key={a.id} className={`carte-avis${a.publie ? '' : ' en-attente'}`}>
                <Etoiles note={a.note} />
                <p className="avis-texte" dir="auto">{a.texte}</p>
                <p className="avis-auteur">
                  <strong dir="auto">{a.auteur}</strong>
                  <span className={`badge ${a.roleAuteur === 'VISITEUR' ? 'statut-brouillon' : 'statut-publie'}`}>{ROLES[a.roleAuteur] ?? a.roleAuteur}</span>
                  {a.emailAuteur && <small>{a.emailAuteur}</small>}
                  <small>{t('le')}{' '}{formaterDateCourte(a.creeLe)}</small>
                </p>
                <div className="liste-annonces-actions">
                  <span className={`badge ${a.publie ? 'statut-publie' : 'statut-brouillon'}`}>{a.publie ? t('Sur l’accueil') : t('Retiré')}</span>
                  {!a.vu && <span className="badge statut-soumis">{t('Nouveau')}</span>}
                  <small />
                  {!a.vu && a.publie && (
                    <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={() => decider(a, {})}>
                      <Icone nom="verifie" taille={14} />{' '}{t('Garder')}
                    </button>
                  )}
                  <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={() => decider(a, { publie: !a.publie })}>
                    <Icone nom={a.publie ? 'masque' : 'surveille'} taille={14} /> {a.publie ? t('Retirer de l’accueil') : t('Remettre sur l’accueil')}
                  </button>
                  <button type="button" className="bouton bouton-danger bouton-petit" disabled={action.envoi} onClick={() => supprimer(a)}>
                    <Icone nom="supprimer" taille={14} />{' '}{t('Supprimer')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
