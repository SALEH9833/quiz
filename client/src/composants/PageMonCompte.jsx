import { useSession } from '../session/useSession.js'
import { Avatar } from './Avatar.jsx'
import { EnTetePage } from './EnTetePage.jsx'
import { FormulairesCompte } from './FormulairesCompte.jsx'
import { DeuxFacteurs } from './DeuxFacteurs.jsx'
import { formaterDate } from '../outils/format.js'
import { libelleRole } from '../outils/espace.js'


// « Mon compte », le même pour tous les espaces : ses informations et leur modification (la déconnexion est dans la barre latérale)
export function PageMonCompte() {
  const { utilisateur } = useSession()
  return (
    <>
      <EnTetePage titre="Mon compte" resume="Votre pseudo, votre e-mail, votre mot de passe et la double authentification." />

      <div className="carte carte-identite">
        <Avatar utilisateur={utilisateur} grand />
        <dl>
          <div><dt>Pseudo</dt><dd>{utilisateur.pseudo}</dd></div>
          <div><dt>E-mail</dt><dd>{utilisateur.email}</dd></div>
          <div><dt>Rôle</dt><dd>{libelleRole(utilisateur)}</dd></div>
          <div><dt>Membre depuis</dt><dd>{formaterDate(utilisateur.creeLe)}</dd></div>
        </dl>
      </div>

      <DeuxFacteurs />

      <FormulairesCompte />
    </>
  )
}
