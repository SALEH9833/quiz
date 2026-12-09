import { useNavigate } from 'react-router'
import { useSession } from '../../session/useSession.js'
import { Avatar } from '../../composants/Avatar.jsx'
import { EnTetePage } from '../../composants/EnTetePage.jsx'
import { FormulairesCompte } from '../../composants/FormulairesCompte.jsx'
import { Icone } from '../../composants/Icone.jsx'
import { formaterDate } from '../../outils/format.js'

const ROLES = { ADMIN: 'Administrateur', CREATEUR: 'Créateur' }

// « Mon compte » pour l'équipe : ses informations et la déconnexion, sans quitter l'espace
export function MonCompte() {
  const { utilisateur, deconnecter } = useSession()
  const naviguer = useNavigate()
  return (
    <>
      <EnTetePage titre="Mon compte" resume="Votre pseudo, votre e-mail et votre mot de passe." />

      <div className="carte carte-identite">
        <Avatar utilisateur={utilisateur} grand />
        <dl>
          <div><dt>Pseudo</dt><dd>{utilisateur.pseudo}</dd></div>
          <div><dt>E-mail</dt><dd>{utilisateur.email}</dd></div>
          <div><dt>Rôle</dt><dd>{ROLES[utilisateur.role]}</dd></div>
          <div><dt>Membre depuis</dt><dd>{formaterDate(utilisateur.creeLe)}</dd></div>
        </dl>
        <button type="button" className="bouton bouton-secondaire" onClick={() => { naviguer('/connexion'); deconnecter() }}>
          <Icone nom="sortie" taille={18} /> Se déconnecter
        </button>
      </div>

      <FormulairesCompte />
    </>
  )
}
