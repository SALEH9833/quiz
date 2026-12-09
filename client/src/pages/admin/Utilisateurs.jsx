import { useState } from 'react'
import { api, parametres } from '../../api.js'
import { useApi } from '../../hooks/useApi.js'
import { useDelai } from '../../hooks/useDelai.js'
import { useEnvoi } from '../../hooks/useEnvoi.js'
import { useSession } from '../../session/useSession.js'
import { Avatar } from '../../composants/Avatar.jsx'
import { Chargement } from '../../composants/Chargement.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { MessageErreur } from '../../composants/MessageErreur.jsx'
import { Pagination } from '../../composants/Pagination.jsx'
import { formaterDate, pluriel } from '../../outils/format.js'

const ROLES = [
  { valeur: 'JOUEUR', libelle: 'Joueur' },
  { valeur: 'CREATEUR', libelle: 'Créateur' },
  { valeur: 'ADMIN', libelle: 'Admin' },
]

// BF-A04 : promouvoir un joueur en créateur, désactiver un compte (RG-17)
export function Utilisateurs() {
  const { utilisateur: moi } = useSession()
  const [recherche, setRecherche] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const q = useDelai(recherche.trim(), 300)
  const liste = useApi(`/admin/utilisateurs${parametres({ q, role, page: page > 1 ? page : '' })}`)
  const action = useEnvoi()

  function modifier(u, corps) {
    if (corps.actif === false && !window.confirm(`Désactiver le compte de ${u.pseudo} ? Il sera déconnecté immédiatement.`)) return
    if (corps.role === 'ADMIN' && !window.confirm(`Donner tous les droits d’administration à ${u.pseudo} ?`)) return
    action.envoyer(() => api.patch(`/admin/utilisateurs/${u.id}`, corps)).then(liste.recharger).catch(() => {})
  }

  return (
    <>
      <EnTetePage titre="Utilisateurs"
        resume={liste.donnees ? `${liste.donnees.total} compte${liste.donnees.total > 1 ? 's' : ''}. Promouvez un joueur en créateur, ou désactivez un compte.` : null} />
      <form className="filtres" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="champ champ-large">
          <label htmlFor="recherche-utilisateur">Rechercher</label>
          <input id="recherche-utilisateur" type="search" placeholder="Pseudo ou e-mail…" maxLength={100} value={recherche}
            onChange={(e) => { setRecherche(e.target.value); setPage(1) }} />
        </div>
        <div className="champ">
          <label htmlFor="filtre-role">Rôle</label>
          <select id="filtre-role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1) }}>
            <option value="">Tous</option>
            {ROLES.map((r) => <option key={r.valeur} value={r.valeur}>{r.libelle}</option>)}
          </select>
        </div>
      </form>

      <MessageErreur erreur={action.erreur ?? liste.erreur} reessayer={liste.erreur ? liste.recharger : undefined} />
      {liste.chargement && !liste.donnees && <Chargement />}
      {liste.donnees && (
        <>
          <p className="resultats">{pluriel(liste.donnees.total, 'utilisateur')}</p>
          <div className="defilement">
            <table className="tableau">
              <thead>
                <tr>
                  <th scope="col">Utilisateur</th><th scope="col">Inscrit le</th>
                  <th scope="col" className="nombre">Quiz</th><th scope="col" className="nombre">Parties</th>
                  <th scope="col">Rôle</th><th scope="col">Compte</th>
                </tr>
              </thead>
              <tbody>
                {liste.donnees.utilisateurs.map((u) => {
                  const soiMeme = u.id === moi.id
                  return (
                    <tr key={u.id} className={u.actif ? '' : 'inactif'}>
                      <td>
                        <div className="cellule-utilisateur">
                          <Avatar utilisateur={u} />
                          <div><strong>{u.pseudo}</strong>{soiMeme && ' (vous)'}<br /><small className="aide">{u.email}</small></div>
                        </div>
                      </td>
                      <td>{formaterDate(u.creeLe)}</td>
                      <td className="nombre">{u.nombreQuiz}</td>
                      <td className="nombre">{u.nombreParties}</td>
                      <td>
                        <select aria-label={`Rôle de ${u.pseudo}`} value={u.role} disabled={soiMeme || action.envoi}
                          onChange={(e) => modifier(u, { role: e.target.value })}>
                          {ROLES.map((r) => <option key={r.valeur} value={r.valeur}>{r.libelle}</option>)}
                        </select>
                      </td>
                      <td>
                        <button type="button" className={`bouton bouton-lien${u.actif ? ' danger' : ''}`} disabled={soiMeme || action.envoi}
                          onClick={() => modifier(u, { actif: !u.actif })}>
                          {u.actif ? 'Désactiver' : 'Réactiver'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={liste.donnees.page} pages={liste.donnees.pages} changer={setPage} />
        </>
      )}
    </>
  )
}
