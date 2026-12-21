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

const ROLES = { JOUEUR: 'Joueur', CREATEUR: 'Professeur', ADMIN: 'Équipe', VISITEUR: 'Sans compte' }
const FILTRES = [['attente', 'À relire'], ['publies', 'Publiés'], ['tous', 'Tous']]

// Les avis sur le site : on relit, on publie sur l'accueil, on retire ou on supprime
export function Avis() {
  const liste = useApi('/admin/avis')
  const action = useEnvoi()
  const [filtre, setFiltre] = useState('attente')
  const tous = liste.donnees ?? []
  const attente = tous.filter((a) => !a.publie)
  const vus = filtre === 'attente' ? attente : filtre === 'publies' ? tous.filter((a) => a.publie) : tous

  const publier = (a) => action.envoyer(() => api.patch(`/admin/avis/${a.id}`, { publie: !a.publie })).then(liste.recharger).catch(() => {})
  function supprimer(a) {
    if (!window.confirm(`Supprimer l’avis de ${a.auteur} ?`)) return
    action.envoyer(() => api.supprimer(`/admin/avis/${a.id}`)).then(liste.recharger).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre="Avis" resume="Les avis envoyés depuis l’accueil, avec ou sans compte. Un avis n’apparaît sur l’accueil qu’une fois publié ici." />
      <MessageErreur erreur={liste.erreur ?? action.erreur} reessayer={liste.recharger} />
      {liste.chargement && !liste.donnees && <Chargement />}

      {liste.donnees && (
        <div className="filtres-boutons onglets-quiz" role="tablist" aria-label="Filtrer les avis">
          {FILTRES.map(([cle, libelle]) => (
            <button key={cle} type="button" role="tab" aria-selected={filtre === cle} className={`pastille-bouton${filtre === cle ? ' actif' : ''}`} onClick={() => setFiltre(cle)}>
              {libelle}{cle === 'attente' && attente.length > 0 ? ` (${attente.length})` : ''}
            </button>
          ))}
        </div>
      )}
      {liste.donnees && vus.length === 0 && (
        <EtatVide icone="note" titre={filtre === 'attente' ? 'Rien à relire' : 'Aucun avis'} texte="Les nouveaux avis arrivent ici avant d’être publiés." />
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
                  <small>le {formaterDateCourte(a.creeLe)}</small>
                </p>
                <div className="liste-annonces-actions">
                  <span className={`badge ${a.publie ? 'statut-publie' : 'statut-brouillon'}`}>{a.publie ? 'Publié' : 'À relire'}</span>
                  <small />
                  <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={() => publier(a)}>
                    <Icone nom={a.publie ? 'masque' : 'verifie'} taille={14} /> {a.publie ? 'Retirer de l’accueil' : 'Publier'}
                  </button>
                  <button type="button" className="bouton bouton-danger bouton-petit" disabled={action.envoi} onClick={() => supprimer(a)}>
                    <Icone nom="supprimer" taille={14} /> Supprimer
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
