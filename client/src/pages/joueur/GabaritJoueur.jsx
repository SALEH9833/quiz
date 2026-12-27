import { Navigate, useLocation } from 'react-router'
import { useApi } from '../../hooks/useApi.js'
import { useSession } from '../../session/useSession.js'
import { GabaritLateral, Groupe, Lien } from '../../composants/GabaritLateral.jsx'
import { accueilEspace, estEleve, estEquipe } from '../../outils/espace.js'
import { t } from '../../outils/langue.js'

// L'espace du joueur : la même barre latérale que l'équipe, avec ce qui concerne un joueur
export function GabaritJoueur() {
  const { utilisateur } = useSession()
  const { pathname, search } = useLocation()
  if (estEquipe(utilisateur)) return <Navigate to={accueilEspace(utilisateur)} replace />
  return (
    <GabaritLateral accueil="/profil" lienCompte="/profil/compte" onglets>
      <Groupe titre={t('Mon espace')}>
        <Lien to="/profil" icone="tableau" fin>{t('Tableau de bord')}</Lien>
        <LienDevoirs key={`d${pathname}`} />
        <LienExamens key={pathname} />
        <LiensCommunication key={`c${pathname}${search}`} />
        {/* Un élève ne demande pas de compte professeur : c'est l'administration qui les désigne */}
        {!estEleve(utilisateur) && <Lien to="/devenir-professeur" icone="verifie">{t('Compte professeur')}</Lien>}
      </Groupe>
      <Groupe titre={t('Jouer')}>
        <Lien to="/" icone="quiz" fin>{t('Les quiz')}</Lien>
        <Lien to="/classement" icone="trophee">{t('Classements')}</Lien>
        <Lien to="/profil/abonnements" icone="utilisateurs">{t('Abonnements')}</Lien>
      </Groupe>
    </GabaritLateral>
  )
}

// Les compteurs : avis de classe pas encore vus, messages non lus
function LiensCommunication() {
  const { donnees } = useApi('/messages/compteurs')
  return (
    <>
      <Lien to="/profil/classes" icone="utilisateurs" compteur={donnees?.avis}>{t('Ma classe')}</Lien>
      <Lien to="/profil/messages" icone="courriel" compteur={donnees?.messages}>{t('Messages')}</Lien>
    </>
  )
}

// Le compteur : les devoirs de mes classes encore à faire
function LienDevoirs() {
  const devoirs = useApi('/mes-devoirs')
  const aFaire = devoirs.donnees?.filter((x) => x.statut === 'A_FAIRE' || x.statut === 'EN_COURS').length
  return <Lien to="/profil/devoirs" icone="accueil" compteur={aFaire}>{t('Mes devoirs')}</Lien>
}

// Le compteur : les examens qui attendent l'élève
function LienExamens() {
  const examens = useApi('/examens')
  const aPasser = examens.donnees?.filter((x) => x.statut === 'A_PASSER').length
  return <Lien to="/profil/examens" icone="examen" compteur={aPasser}>{t('Mes examens')}</Lien>
}
