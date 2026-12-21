import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { useTitre } from '../hooks/useTitre.js'
import { Chargement } from '../composants/Chargement.jsx'
import { Icone } from '../composants/Icone.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { pluriel } from '../outils/format.js'

// Le lien d'invitation à une classe : on voit la classe ; sans compte, on se connecte ou on s'inscrit
// (et on revient ici) ; connecté, un clic et on est dans la classe.
export function InvitationClasse() {
  useTitre('Rejoindre une classe')
  const { code } = useParams()
  const { utilisateur, actualiser } = useSession()
  const naviguer = useNavigate()
  const { donnees: classe, erreur, chargement } = useApi(`/classes/invitation/${encodeURIComponent(code)}`)
  const [envoi, setEnvoi] = useState(false)
  const [echec, setEchec] = useState(null)
  const retour = `?retour=${encodeURIComponent(`/classe/${code}`)}`

  async function rejoindre() {
    setEnvoi(true)
    setEchec(null)
    try {
      const r = await api.post(`/classes/invitation/${encodeURIComponent(code)}`)
      await actualiser()                  // il devient élève : son espace et son rôle changent
      naviguer('/profil/classes', { state: { message: r.deja ? `Vous êtes déjà dans la classe « ${r.nom} ».` : `Bienvenue dans la classe « ${r.nom} » !` } })
    } catch (err) {
      setEchec(err)
      setEnvoi(false)
    }
  }

  if (chargement) return <Chargement />
  return (
    <section className="page invitation-page">
      <div className="carte invitation-carte">
        <span className="icone-tuile icone-grande"><Icone nom="utilisateurs" taille={30} /></span>
        {erreur ? (
          <>
            <h1>Classe introuvable</h1>
            <p>Ce code n’existe pas ou a été changé. Demandez le bon lien à votre professeur.</p>
            <Link to="/" className="bouton bouton-pilule">Retour à l’accueil</Link>
          </>
        ) : (
          <>
            <p className="sur-titre">Invitation à une classe</p>
            <h1>{classe.nom}</h1>
            <p>Professeur : <strong>{classe.professeur}</strong> · {pluriel(classe.nombreEleves, 'élève')}</p>
            <MessageErreur erreur={echec} />
            {utilisateur ? (
              utilisateur.role === 'JOUEUR' ? (
                <button type="button" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={envoi} onClick={rejoindre}>
                  Rejoindre la classe
                </button>
              ) : <p className="alerte alerte-info">Vous êtes connecté avec un compte professeur : un élève rejoint la classe avec son propre compte.</p>
            ) : (
              <>
                <p className="aide">Connectez-vous pour rejoindre la classe. Pas encore de compte ? Créez-le : vous reviendrez ici ensuite.</p>
                <div className="carte-actions invitation-actions">
                  <Link to={`/connexion${retour}`} className="bouton bouton-pilule bouton-citron">Se connecter</Link>
                  <Link to={`/inscription${retour}`} className="bouton bouton-pilule bouton-secondaire">Créer un compte</Link>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
