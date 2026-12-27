import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { useSession } from '../session/useSession.js'
import { Chargement } from '../composants/Chargement.jsx'
import { Icone } from '../composants/Icone.jsx'
import { MessageErreur } from '../composants/MessageErreur.jsx'
import { pluriel } from '../outils/format.js'
import { t } from '../outils/langue.js'

// le lien d'invitation à un examen. On voit l'examen ; sans compte, on se connecte ou on s'inscrit
// (et on revient ici) ; connecté, un clic et on est inscrit.
export function Invitation() {
  const { code } = useParams()
  const { utilisateur } = useSession()
  const naviguer = useNavigate()
  const { donnees: examen, erreur, chargement } = useApi(`/invitations/${encodeURIComponent(code)}`)
  const [envoi, setEnvoi] = useState(false)
  const [echec, setEchec] = useState(null)
  const retour = `?retour=${encodeURIComponent(`/invitation/${code}`)}`

  async function rejoindre() {
    setEnvoi(true)
    setEchec(null)
    try {
      const r = await api.post(`/invitations/${encodeURIComponent(code)}`)
      naviguer('/profil/examens', { state: { message: r.dejaInscrit ? t('Vous êtes déjà inscrit à « {titre} ».', { titre: r.titre }) : t('Vous êtes inscrit à « {titre} ».', { titre: r.titre }) } })
    } catch (err) {
      setEchec(err)
      setEnvoi(false)
    }
  }

  if (chargement) return <Chargement />
  return (
    <section className="page invitation-page">
      <div className="carte invitation-carte">
        <span className="icone-tuile icone-grande"><Icone nom="examen" taille={30} /></span>
        {erreur ? (
          <>
            <h1>{t('Invitation introuvable')}</h1>
            <p>{t('Ce code n’existe pas, a expiré ou a été désactivé. Demandez le bon lien à votre professeur.')}</p>
            <Link to="/" className="bouton bouton-pilule">{t('Retour à l’accueil')}</Link>
          </>
        ) : (
          <>
            <p className="sur-titre">{t('Invitation à un examen')}</p>
            <h1>{examen.titre}</h1>
            <p>{t('Proposé par')}{' '}<strong>{examen.professeur}</strong> · {pluriel(examen.nombreQuestions, 'question')}{!examen.ouvert && t(' · pas encore ouvert')}</p>
            <MessageErreur erreur={echec} />
            {utilisateur ? (
              <button type="button" className="bouton bouton-pilule bouton-citron bouton-grand" disabled={envoi} onClick={rejoindre}>
                {t('Rejoindre l’examen')}
              </button>
            ) : (
              <>
                <p className="aide">{t('Connectez-vous pour rejoindre l’examen. Pas encore de compte ? Créez-le : vous reviendrez ici ensuite.')}</p>
                <div className="carte-actions invitation-actions">
                  <Link to={`/connexion${retour}`} className="bouton bouton-pilule bouton-citron">{t('Se connecter')}</Link>
                  <Link to={`/inscription${retour}`} className="bouton bouton-pilule bouton-secondaire">{t('Créer un compte')}</Link>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
