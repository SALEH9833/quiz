import { useState } from 'react'
import { api } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { pluriel } from '../../outils/format.js'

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
    <>
      <EnTetePage titre="Catégories" resume="Une catégorie déjà utilisée par un quiz ne peut pas être supprimée." />
      <form className="barre-outils" onSubmit={ajouter}>
        <label className="champ-recherche">
          <Icone nom="etiquette" taille={18} />
          <input placeholder="Nouvelle catégorie" aria-label="Nouvelle catégorie" required minLength={2} maxLength={50}
            value={nom} onChange={(e) => setNom(e.target.value)} />
        </label>
        <button type="submit" className="bouton bouton-pilule" disabled={action.envoi}><Icone nom="plus" taille={16} /> Ajouter</button>
        {donnees && <span className="liste-compte">{pluriel(donnees.length, 'catégorie')}</span>}
      </form>
      <MessageErreur erreur={action.erreur ?? erreur} reessayer={erreur ? recharger : undefined} />
      {chargement && !donnees && <Chargement />}
      {donnees && (
        <ul className="grille-cartes grille-cartes-petites">
          {donnees.map((c) => (
            <li key={c.id} className="carte-element carte-element-ligne">
              <span className="icone-tuile"><Icone nom="etiquette" /></span>
              <strong>{c.nom}</strong>
              <button type="button" className="bouton-icone bouton-icone-danger" disabled={action.envoi} onClick={() => supprimer(c)}
                aria-label={`Supprimer ${c.nom}`} title="Supprimer">
                <Icone nom="faux" taille={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
