import { Navigate } from 'react-router'
import { useSession } from '../../session/useSession.js'
import { GabaritLateral, Groupe, Lien } from '../../composants/GabaritLateral.jsx'
import { accueilEspace, estEquipe } from '../../outils/espace.js'

// L'espace du joueur : la même barre latérale que l'équipe, avec ce qui concerne un joueur
export function GabaritJoueur() {
  const { utilisateur } = useSession()
  if (estEquipe(utilisateur)) return <Navigate to={accueilEspace(utilisateur)} replace />
  return (
    <GabaritLateral accueil="/profil" etiquette="Joueur" lienCompte="/profil/compte">
      <Groupe titre="Mon espace">
        <Lien to="/profil" icone="tableau" fin>Tableau de bord</Lien>
      </Groupe>
      <Groupe titre="Jouer">
        <Lien to="/" icone="quiz" fin>Les quiz</Lien>
        <Lien to="/classement" icone="trophee">Classements</Lien>
      </Groupe>
    </GabaritLateral>
  )
}
