import { useLocation } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { GabaritLateral, Groupe, Lien } from '../../composants/GabaritLateral.jsx'
import { accueilEspace } from '../../outils/espace.js'

// L'espace de l'équipe (créateurs et admins) : rien du site public
export function GabaritEspace() {
  const { utilisateur } = useSession()
  const { pathname } = useLocation()
  const admin = utilisateur.role === 'ADMIN'
  return (
    <GabaritLateral accueil={accueilEspace(utilisateur)} etiquette={admin ? 'Admin' : 'Créateur'} lienCompte="/compte">
      {/* key : le compteur « à valider » se recharge à chaque changement de page */}
      {admin && <Administration key={pathname} />}
      <Groupe titre="Création">
        <Lien to="/createur" icone="quiz" fin>Mes quiz</Lien>
        <Lien to="/createur/nouveau" icone="plus">Nouveau quiz</Lien>
        <Lien to="/createur/rapports" icone="rapport">Rapports</Lien>
      </Groupe>
    </GabaritLateral>
  )
}

function Administration() {
  const aValider = useApi('/admin/quiz?statut=SOUMIS')
  return (
    <Groupe titre="Administration">
      <Lien to="/admin" icone="tableau" fin>Tableau de bord</Lien>
      <Lien to="/admin/quiz" icone="bouclier" compteur={aValider.donnees?.length}>Quiz à valider</Lien>
      <Lien to="/admin/utilisateurs" icone="utilisateurs">Utilisateurs</Lien>
      <Lien to="/admin/categories" icone="etiquette">Catégories</Lien>
      <Lien to="/admin/parties" icone="liste">Scores</Lien>
    </Groupe>
  )
}
