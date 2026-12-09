import { useState } from 'react'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { useSession } from '../../session/useSession.js'
import { ChampRecherche } from '../../composants/BarreOutils.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { formaterDateCourte, pluriel } from '../../outils/format.js'

// BF-A03 : tout créateur peut ajouter une catégorie et renommer les siennes ; pour en supprimer une,
// il le demande à l'admin. L'admin renomme toutes les catégories, accepte (supprime) ou refuse les demandes.
export function Categories() {
  const { utilisateur } = useSession()
  const admin = utilisateur.role === 'ADMIN'
  const { donnees, erreur, chargement, recharger } = useApi('/createur/categories')
  const [nom, setNom] = useState('')
  const [recherche, setRecherche] = useState('')
  const [edition, setEdition] = useState(null)        // { id, nom } de la catégorie en cours de renommage
  const action = useEnvoi()

  function ajouter(e) {
    e.preventDefault()
    action.envoyer(() => api.post('/createur/categories', { nom })).then(() => { setNom(''); recharger() }).catch(() => {})
  }
  function renommer(e) {
    e.preventDefault()
    action.envoyer(() => api.patch(`/createur/categories/${edition.id}`, { nom: edition.nom }))
      .then(() => { setEdition(null); recharger() }).catch(() => {})
  }
  function supprimer(c) {
    if (!window.confirm(`Supprimer la catégorie « ${c.nom} » ?`)) return
    action.envoyer(() => api.supprimer(`/admin/categories/${c.id}`)).then(recharger).catch(() => {})
  }
  function demander(c) {
    if (!window.confirm(`Demander à l’administrateur de supprimer « ${c.nom} » ?`)) return
    action.envoyer(() => api.post(`/createur/categories/${c.id}/suppression`)).then(recharger).catch(() => {})
  }
  // Le créateur annule sa demande ; l'admin la refuse
  function retirerDemande(c) {
    action.envoyer(() => api.supprimer(`/createur/categories/${c.id}/suppression`)).then(recharger).catch(() => {})
  }
  const demandes = donnees?.filter((c) => c.demandeSuppression).length ?? 0

  const texte = recherche.trim().toLowerCase()
  const visibles = donnees?.filter((c) => !texte || c.nom.toLowerCase().includes(texte)) ?? []

  return (
    <>
      <EnTetePage titre="Catégories"
        resume={admin
          ? 'Renommez n’importe quelle catégorie. Une catégorie utilisée par un quiz ne peut pas être supprimée.'
          : 'Ajoutez les catégories dont vos quiz ont besoin et renommez les vôtres. Pour en supprimer une, demandez-le à l’administrateur.'} />
      {admin && demandes > 0 && (
        <p className="alerte alerte-info"><strong>{pluriel(demandes, 'demande', 'demandes')} de suppression</strong> en attente : elles sont en tête de liste.</p>
      )}

      <form className="carte carte-ajout-ligne" onSubmit={ajouter}>
        <span className="icone-tuile"><Icone nom="plus" /></span>
        <input className="champ-nu" placeholder="Nom de la nouvelle catégorie" aria-label="Nouvelle catégorie"
          required minLength={2} maxLength={50} value={nom} onChange={(e) => setNom(e.target.value)} />
        <button type="submit" className="bouton bouton-pilule" disabled={action.envoi}>Ajouter</button>
      </form>

      <div className="barre-outils">
        <ChampRecherche valeur={recherche} changer={setRecherche} placeholder="Chercher une catégorie" maxLength={50} />
        {donnees && <span className="liste-compte">{pluriel(donnees.length, 'catégorie')}</span>}
      </div>

      <MessageErreur erreur={action.erreur ?? erreur} reessayer={erreur ? recharger : undefined} />
      {chargement && !donnees && <Chargement />}
      <ul className="grille-cartes grille-cartes-larges">
        {visibles.map((c) => (
          <li key={c.id} className={`carte-element${c.demandeSuppression ? ' carte-demande' : ''}`}>
            {edition?.id === c.id ? (
              <form className="renommer" onSubmit={renommer}>
                <input className="champ-nu champ-encadre" aria-label={`Nouveau nom pour ${c.nom}`} autoFocus
                  required minLength={2} maxLength={50} value={edition.nom} onChange={(e) => setEdition({ ...edition, nom: e.target.value })} />
                <div className="carte-actions">
                  <button type="submit" className="bouton bouton-petit" disabled={action.envoi}><Icone nom="juste" taille={16} /> Enregistrer</button>
                  <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setEdition(null)}>Annuler</button>
                </div>
              </form>
            ) : (
              <>
                <div className="carte-element-haut">
                  <span className="icone-tuile"><Icone nom="etiquette" /></span>
                  <div className="carte-element-titre">
                    <strong>{c.nom}</strong>
                    <small>{pluriel(c.nombreQuiz, 'quiz')} · {c.parMoi ? 'créée par vous' : c.createur ? `créée par ${c.createur}` : 'catégorie de départ'}</small>
                  </div>
                </div>
                {c.demandeSuppression && (
                  <p className="bandeau-demande">
                    <Icone nom="supprimer" taille={14} />
                    Suppression demandée {c.demandeSuppression.parMoi ? 'par vous' : `par ${c.demandeSuppression.par}`} le {formaterDateCourte(c.demandeSuppression.le)}
                  </p>
                )}
                <div className="carte-actions">
                  {c.modifiable && (
                    <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => setEdition({ id: c.id, nom: c.nom })}>
                      <Icone nom="modifier" taille={16} /> Renommer
                    </button>
                  )}
                  {admin && c.demandeSuppression && (
                    <button type="button" className="bouton bouton-secondaire bouton-petit" disabled={action.envoi} onClick={() => retirerDemande(c)}>
                      Refuser la demande
                    </button>
                  )}
                  {admin && (
                    <button type="button" className="bouton bouton-danger bouton-petit pousse-droite" disabled={action.envoi || c.nombreQuiz > 0}
                      title={c.nombreQuiz > 0 ? 'Utilisée par des quiz : changez d’abord leur catégorie' : undefined} onClick={() => supprimer(c)}>
                      <Icone nom="supprimer" taille={16} /> Supprimer
                    </button>
                  )}
                  {!admin && !c.demandeSuppression && (
                    <button type="button" className="bouton bouton-secondaire bouton-petit pousse-droite" disabled={action.envoi} onClick={() => demander(c)}>
                      <Icone nom="supprimer" taille={16} /> Demander la suppression
                    </button>
                  )}
                  {!admin && c.demandeSuppression?.parMoi && (
                    <button type="button" className="bouton bouton-secondaire bouton-petit pousse-droite" disabled={action.envoi} onClick={() => retirerDemande(c)}>
                      Annuler ma demande
                    </button>
                  )}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
