import { useState } from 'react'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Champ } from '../../composants/Champ.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'

// BF-A03
export function Categories() {
  const { donnees, erreur, chargement, recharger } = useApi('/categories')
  const [nom, setNom] = useState('')
  const action = useEnvoi()

  function ajouter(e) {
    e.preventDefault()
    action.envoyer(() => api.post('/admin/categories', { nom })).then(() => { setNom(''); recharger() }).catch(() => {})
  }
  function supprimer(c) {
    if (!window.confirm(`Supprimer la catégorie « ${c.nom} » ?`)) return
    action.envoyer(() => api.supprimer(`/admin/categories/${c.id}`)).then(recharger).catch(() => {})
  }

  return (
    <div className="page">
      <EnTetePage titre="Catégories" resume={donnees ? `${donnees.length} catégories pour ranger les quiz.` : null} />
      <form className="carte formulaire formulaire-ligne" onSubmit={ajouter}>
        <Champ label="Nouvelle catégorie" required minLength={2} maxLength={50} value={nom} onChange={(e) => setNom(e.target.value)} />
        <button type="submit" className="bouton" disabled={action.envoi}>Ajouter</button>
      </form>
      <MessageErreur erreur={action.erreur ?? erreur} reessayer={erreur ? recharger : undefined} />
      {chargement && !donnees && <Chargement />}
      {donnees && (
        <ul className="liste-simple">
          {donnees.map((c) => (
            <li key={c.id}>
              <span>{c.nom}</span>
              <button type="button" className="bouton bouton-lien danger" disabled={action.envoi} onClick={() => supprimer(c)}>Supprimer</button>
            </li>
          ))}
        </ul>
      )}
      <p className="aide">Une catégorie utilisée par au moins un quiz ne peut pas être supprimée.</p>
    </div>
  )
}
